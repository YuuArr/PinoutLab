# RPi.GPIO dan gpiozero tiruan untuk simulator Rangkai.
# Semua akses pin diteruskan ke modul JavaScript `rk_host`.
import sys
import types
import time as _time
import signal as _signal

import rk_host

# ---------------------------------------------------------------- penjadwal
# Tugas latar belakang (blink, callback tombol) dijalankan saat program tidur.
_tasks = []  # daftar [waktu_berikutnya_detik, fungsi]


def _now():
    return rk_host.now_us() / 1e6


def _schedule(at, fn):
    entry = [at, fn]
    _tasks.append(entry)
    return entry


def _cancel(entry):
    if entry in _tasks:
        _tasks.remove(entry)


def _sleep(seconds):
    end = _now() + max(0.0, float(seconds))
    while True:
        due = min((t for t in _tasks), key=lambda t: t[0], default=None)
        if due is None or due[0] > end:
            rk_host.sleep_us(max(0, (end - _now()) * 1e6))
            return
        rk_host.sleep_us(max(0, (due[0] - _now()) * 1e6))
        _cancel(due)
        due[1]()


def _pause():
    while True:
        _sleep(1)


_time.sleep = _sleep
_time.time = _now
_time.monotonic = _now
_time.perf_counter = _now
_signal.pause = _pause

# ---------------------------------------------------------------- RPi.GPIO
gpio = types.ModuleType("RPi.GPIO")
gpio.BCM = 11
gpio.BOARD = 10
gpio.OUT = 0
gpio.IN = 1
gpio.HIGH = 1
gpio.LOW = 0
gpio.PUD_OFF = 20
gpio.PUD_DOWN = 21
gpio.PUD_UP = 22
gpio.RISING = 31
gpio.FALLING = 32
gpio.BOTH = 33
gpio._mode = None


def _bcm(channel):
    if gpio._mode is None:
        raise RuntimeError("Panggil GPIO.setmode(GPIO.BCM) atau GPIO.setmode(GPIO.BOARD) dulu.")
    if gpio._mode == gpio.BOARD:
        bcm = rk_host.board_to_bcm(int(channel))
        if bcm < 0:
            raise ValueError("Pin fisik %s bukan pin GPIO." % channel)
        return bcm
    return int(channel)


def _setmode(mode):
    gpio._mode = mode


def _setup(channel, direction, pull_up_down=20, initial=None):
    for ch in channel if isinstance(channel, (list, tuple)) else [channel]:
        bcm = _bcm(ch)
        if direction == gpio.OUT:
            rk_host.setup(bcm, "output")
            if initial is not None:
                rk_host.write(bcm, 1 if initial else 0)
        else:
            mode = {22: "pullup", 21: "pulldown"}.get(pull_up_down, "input")
            rk_host.setup(bcm, mode)


def _output(channel, value):
    chans = channel if isinstance(channel, (list, tuple)) else [channel]
    vals = value if isinstance(value, (list, tuple)) else [value] * len(chans)
    for ch, v in zip(chans, vals):
        rk_host.write(_bcm(ch), 1 if v else 0)


def _input(channel):
    return rk_host.read(_bcm(channel))


def _cleanup(channel=None):
    _tasks.clear()
    rk_host.cleanup()


class _PWM:
    def __init__(self, channel, frequency):
        self._bcm = _bcm(channel)
        self._freq = float(frequency)
        self._duty = 0.0

    def start(self, duty):
        self._duty = float(duty)
        rk_host.pwm(self._bcm, self._freq, self._duty / 100)

    def ChangeDutyCycle(self, duty):
        self.start(duty)

    def ChangeFrequency(self, freq):
        self._freq = float(freq)
        rk_host.pwm(self._bcm, self._freq, self._duty / 100)

    def stop(self):
        rk_host.pwm(self._bcm, self._freq, 0)


def _unsupported(name):
    def fn(*args, **kwargs):
        rk_host.unsupported(name)
    return fn


gpio.setmode = _setmode
gpio.getmode = lambda: gpio._mode
gpio.setwarnings = lambda flag: None
gpio.setup = _setup
gpio.output = _output
gpio.input = _input
gpio.cleanup = _cleanup
gpio.PWM = _PWM
gpio.add_event_detect = _unsupported("GPIO.add_event_detect")
gpio.wait_for_edge = _unsupported("GPIO.wait_for_edge")

rpi = types.ModuleType("RPi")
rpi.GPIO = gpio
sys.modules["RPi"] = rpi
sys.modules["RPi.GPIO"] = gpio

# ---------------------------------------------------------------- gpiozero
zero = types.ModuleType("gpiozero")
POLL_S = 0.01


def _pin(pin):
    if isinstance(pin, str):
        if pin.upper().startswith("GPIO"):
            return int(pin[4:])
        if pin.upper().startswith("BOARD"):
            return rk_host.board_to_bcm(int(pin[5:]))
    return int(pin)


class LED:
    def __init__(self, pin, active_high=True, initial_value=False):
        self.pin = _pin(pin)
        self._active_high = active_high
        self._blink = None
        rk_host.setup(self.pin, "output")
        self._set(bool(initial_value))

    def _set(self, on):
        self._on = on
        rk_host.write(self.pin, 1 if on == self._active_high else 0)

    def _stop_blink(self):
        if self._blink is not None:
            _cancel(self._blink)
            self._blink = None

    def on(self):
        self._stop_blink()
        self._set(True)

    def off(self):
        self._stop_blink()
        self._set(False)

    def toggle(self):
        self._stop_blink()
        self._set(not self._on)

    def blink(self, on_time=1, off_time=1, n=None, background=True):
        self._stop_blink()
        state = {"left": n * 2 if n else None}

        def step(turn_on):
            if state["left"] is not None:
                if state["left"] == 0:
                    self._blink = None
                    return
                state["left"] -= 1
            self._set(turn_on)
            self._blink = _schedule(_now() + (on_time if turn_on else off_time), lambda: step(not turn_on))

        step(True)
        if not background:
            _sleep((on_time + off_time) * (n or 1))

    @property
    def is_lit(self):
        return self._on

    @property
    def value(self):
        return 1 if self._on else 0

    @value.setter
    def value(self, v):
        self.on() if v else self.off()

    def close(self):
        self.off()


class PWMLED(LED):
    FREQ = 100

    def _set(self, on):
        self.value = 1.0 if on else 0.0

    @property
    def value(self):
        return self._value

    @value.setter
    def value(self, v):
        v = min(1.0, max(0.0, float(v)))
        self._value = v
        self._on = v > 0
        rk_host.pwm(self.pin, self.FREQ, v if self._active_high else 1 - v)

    @property
    def is_lit(self):
        return self._value > 0


class Button:
    def __init__(self, pin, pull_up=True, bounce_time=None):
        self.pin = _pin(pin)
        self._pull_up = pull_up
        rk_host.setup(self.pin, "pullup" if pull_up else "pulldown")
        self.when_pressed = None
        self.when_released = None
        self._last = self.is_pressed
        self._poll = _schedule(_now() + POLL_S, self._check)

    def _check(self):
        now = self.is_pressed
        if now != self._last:
            self._last = now
            cb = self.when_pressed if now else self.when_released
            if cb:
                cb()
        self._poll = _schedule(_now() + POLL_S, self._check)

    @property
    def is_pressed(self):
        level = rk_host.read(self.pin)
        return level == 0 if self._pull_up else level == 1

    @property
    def value(self):
        return 1 if self.is_pressed else 0

    def wait_for_press(self, timeout=None):
        end = None if timeout is None else _now() + timeout
        while not self.is_pressed and (end is None or _now() < end):
            _sleep(POLL_S)

    def wait_for_release(self, timeout=None):
        end = None if timeout is None else _now() + timeout
        while self.is_pressed and (end is None or _now() < end):
            _sleep(POLL_S)

    def close(self):
        _cancel(self._poll)


class Buzzer(LED):
    pass


zero.LED = LED
zero.PWMLED = PWMLED
zero.Button = Button
zero.Buzzer = Buzzer
sys.modules["gpiozero"] = zero
