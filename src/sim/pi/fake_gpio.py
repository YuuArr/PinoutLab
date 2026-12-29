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
    def beep(self, on_time=1, off_time=1, n=None, background=True):
        return self.blink(on_time, off_time, n, background)


zero.LED = LED
zero.PWMLED = PWMLED
zero.Button = Button
zero.Buzzer = Buzzer
sys.modules["gpiozero"] = zero


class DigitalInputDevice:
    def __init__(self, pin, pull_up=False, active_state=None, bounce_time=None):
        self.pin = _pin(pin)
        self._pull_up = pull_up
        rk_host.setup(self.pin, "pullup" if pull_up else "input")
        self._active_low = pull_up if active_state is None else not active_state
        self.when_activated = None
        self.when_deactivated = None
        self._last = self.is_active
        self._poll = _schedule(_now() + POLL_S, self._check)

    def _check(self):
        now = self.is_active
        if now != self._last:
            self._last = now
            cb = self.when_activated if now else self.when_deactivated
            if cb:
                cb()
        self._poll = _schedule(_now() + POLL_S, self._check)

    @property
    def is_active(self):
        level = rk_host.read(self.pin)
        return level == 0 if self._active_low else level == 1

    @property
    def value(self):
        return 1 if self.is_active else 0

    def wait_for_active(self, timeout=None):
        end = None if timeout is None else _now() + timeout
        while not self.is_active and (end is None or _now() < end):
            _sleep(POLL_S)
        return self.is_active

    def wait_for_inactive(self, timeout=None):
        end = None if timeout is None else _now() + timeout
        while self.is_active and (end is None or _now() < end):
            _sleep(POLL_S)
        return not self.is_active

    def close(self):
        _cancel(self._poll)


class MotionSensor(DigitalInputDevice):
    """PIR HC-SR501: OUT HIGH = ada gerakan."""

    def __init__(self, pin, pull_up=False, **kwargs):
        super().__init__(pin, pull_up=pull_up)

    motion_detected = DigitalInputDevice.is_active
    wait_for_motion = DigitalInputDevice.wait_for_active
    wait_for_no_motion = DigitalInputDevice.wait_for_inactive

    @property
    def when_motion(self):
        return self.when_activated

    @when_motion.setter
    def when_motion(self, fn):
        self.when_activated = fn

    @property
    def when_no_motion(self):
        return self.when_deactivated

    @when_no_motion.setter
    def when_no_motion(self, fn):
        self.when_deactivated = fn


class OutputDevice(LED):
    def __init__(self, pin, active_high=True, initial_value=False):
        super().__init__(pin, active_high=active_high, initial_value=initial_value)

    @property
    def is_active(self):
        return self._on


class RGBLED:
    """LED RGB katoda bersama, tiap kaki dengan PWM."""

    def __init__(self, red, green, blue, active_high=True, initial_value=(0, 0, 0), pwm=True):
        self._leds = [PWMLED(p, active_high=active_high) if pwm else LED(p, active_high=active_high) for p in (red, green, blue)]
        self.color = initial_value

    @property
    def color(self):
        return tuple(float(l.value) for l in self._leds)

    @color.setter
    def color(self, rgb):
        for led, v in zip(self._leds, rgb):
            led.value = v

    @property
    def value(self):
        return self.color

    @value.setter
    def value(self, rgb):
        self.color = rgb

    red = property(lambda self: self._leds[0].value, lambda self, v: setattr(self._leds[0], "value", v))
    green = property(lambda self: self._leds[1].value, lambda self, v: setattr(self._leds[1], "value", v))
    blue = property(lambda self: self._leds[2].value, lambda self, v: setattr(self._leds[2], "value", v))

    def on(self):
        self.color = (1, 1, 1)

    def off(self):
        self.color = (0, 0, 0)

    def toggle(self):
        self.color = tuple(1 - v for v in self.color)

    def close(self):
        self.off()


zero.DigitalInputDevice = DigitalInputDevice
zero.MotionSensor = MotionSensor
zero.OutputDevice = OutputDevice
zero.DigitalOutputDevice = OutputDevice
zero.RGBLED = RGBLED

# ---------------------------------------------------------------- board + adafruit_dht
board = types.ModuleType("board")
for _n in range(28):
    setattr(board, "D%d" % _n, _n)
board.SDA = 2
board.SCL = 3
sys.modules["board"] = board

dht_mod = types.ModuleType("adafruit_dht")


class _DHTBase:
    MIN_INTERVAL = 2.0

    def __init__(self, pin, use_pulseio=True):
        self.pin = _pin(pin)
        self._last = None
        self._t = None
        self._h = None

    def measure(self):
        now = _now()
        if self._last is not None and now - self._last < self.MIN_INTERVAL:
            return
        self._last = now
        t = rk_host.dht_read(self.pin, 0)
        if t != t:  # NaN: sensor tidak menjawab
            raise RuntimeError("DHT sensor not found, check wiring")
        self._t = float(t)
        self._h = float(rk_host.dht_read(self.pin, 1))

    @property
    def temperature(self):
        self.measure()
        return self._t

    @property
    def humidity(self):
        self.measure()
        return self._h

    def exit(self):
        pass


class DHT22(_DHTBase):
    pass


class DHT11(_DHTBase):
    MIN_INTERVAL = 1.0

    def measure(self):
        super().measure()
        self._t = float(round(self._t))
        self._h = float(round(self._h))


dht_mod.DHT22 = DHT22
dht_mod.DHT11 = DHT11
sys.modules["adafruit_dht"] = dht_mod

# ---------------------------------------------------------------- RPLCD (LCD I2C PCF8574)
rplcd = types.ModuleType("RPLCD")
rplcd_i2c = types.ModuleType("RPLCD.i2c")
_ROW_OFFSETS = (0x00, 0x40, 0x14, 0x54)


class CharLCD:
    """LCD HD44780 lewat PCF8574. API sama dengan RPLCD.i2c.CharLCD."""

    def __init__(self, i2c_expander="PCF8574", address=0x27, expander_params=None, port=1, cols=16, rows=2,
                 dotsize=8, charmap="A00", auto_linebreaks=True, backlight_enabled=True):
        self._addr = address
        self.cols = cols
        self.rows = rows
        self.auto_linebreaks = auto_linebreaks
        self._bl = 0x08 if backlight_enabled else 0
        self._row = 0
        self._col = 0
        self._expander(0)
        _sleep(0.05)
        for nib in (0x30, 0x30, 0x30, 0x20):
            self._write4(nib, 0)
            _sleep(0.0045)
        self.command(0x20 | (0x08 if rows > 1 else 0))
        self.command(0x0C)
        self.clear()
        self.command(0x06)

    def _expander(self, value):
        if not rk_host.i2c_begin(self._addr):
            return
        rk_host.i2c_byte((value | self._bl) & 0xFF)
        rk_host.i2c_end()

    def _write4(self, nibble, rs):
        self._expander(nibble | rs)
        self._expander(nibble | rs | 0x04)
        self._expander(nibble | rs)

    def _send(self, value, rs):
        self._write4(value & 0xF0, rs)
        self._write4((value << 4) & 0xF0, rs)

    def command(self, value):
        self._send(value, 0)

    def write(self, value):
        self._send(value, 1)

    def clear(self):
        self.command(0x01)
        self._row = 0
        self._col = 0
        _sleep(0.002)

    def home(self):
        self.command(0x02)
        self._row = 0
        self._col = 0
        _sleep(0.002)

    @property
    def cursor_pos(self):
        return (self._row, self._col)

    @cursor_pos.setter
    def cursor_pos(self, pos):
        row, col = pos
        self._row = max(0, min(self.rows - 1, row))
        self._col = max(0, min(self.cols - 1, col))
        self.command(0x80 | (_ROW_OFFSETS[self._row] + self._col))

    @property
    def backlight_enabled(self):
        return self._bl != 0

    @backlight_enabled.setter
    def backlight_enabled(self, on):
        self._bl = 0x08 if on else 0
        self._expander(0)

    @property
    def display_enabled(self):
        return True

    @display_enabled.setter
    def display_enabled(self, on):
        self.command(0x0C if on else 0x08)

    def write_string(self, text):
        for ch in str(text):
            if ch == "\n":
                self.cursor_pos = (min(self.rows - 1, self._row + 1), self._col)
            elif ch == "\r":
                self.cursor_pos = (self._row, 0)
            else:
                code = 0xDF if ch == "\u00b0" else ord(ch) if ord(ch) < 256 else ord("?")
                self.write(code)
                self._col += 1
                if self._col >= self.cols and self.auto_linebreaks:
                    self.cursor_pos = ((self._row + 1) % self.rows, 0)

    def create_char(self, location, bitmap):
        self.command(0x40 | ((location & 7) << 3))
        for row in bitmap[:8]:
            self.write(row & 0x1F)
        self.cursor_pos = (self._row, self._col)

    def close(self, clear=False):
        if clear:
            self.clear()


rplcd_i2c.CharLCD = CharLCD
rplcd.i2c = rplcd_i2c
sys.modules["RPLCD"] = rplcd
sys.modules["RPLCD.i2c"] = rplcd_i2c

# ---------------------------------------------------------------- w1thermsensor (DS18B20 di GPIO4, dtoverlay=w1-gpio)
w1 = types.ModuleType("w1thermsensor")
_W1_PIN = 4


class NoSensorFoundError(Exception):
    pass


class SensorNotReadyError(Exception):
    pass


class Unit:
    DEGREES_C = "celsius"
    DEGREES_F = "fahrenheit"
    KELVIN = "kelvin"


class Sensor:
    DS18B20 = 0x28


class W1ThermSensor:
    """API sama dengan w1thermsensor 2.x. Bus 1-Wire Raspberry Pi ada di GPIO4 (pin fisik 7)."""

    def __init__(self, sensor_type=None, sensor_id=None):
        if rk_host.ds18b20(_W1_PIN, 0) < 1:
            raise NoSensorFoundError("No Unknown temperature sensor with id '' found (periksa kabel DAT ke GPIO4 dan catu probe)")
        self.type = Sensor.DS18B20
        self.id = sensor_id or "3c01d607e348"
        self.name = "DS18B20"

    @classmethod
    def get_available_sensors(cls, types=None):
        return [cls() for _ in range(int(rk_host.ds18b20(_W1_PIN, 0)))]

    def get_temperature(self, unit=Unit.DEGREES_C):
        c = rk_host.ds18b20(_W1_PIN, 1)
        if c != c:
            raise SensorNotReadyError("Sensor is not yet ready to read temperature")
        c = round(float(c) * 16) / 16
        if unit == Unit.DEGREES_F:
            return c * 1.8 + 32
        if unit == Unit.KELVIN:
            return c + 273.15
        return c

    def get_temperatures(self, units):
        return [self.get_temperature(u) for u in units]

    def set_resolution(self, resolution, persist=False):
        pass


w1.W1ThermSensor = W1ThermSensor
w1.Unit = Unit
w1.Sensor = Sensor
w1.NoSensorFoundError = NoSensorFoundError
w1.SensorNotReadyError = SensorNotReadyError
sys.modules["w1thermsensor"] = w1

# ---------------------------------------------------------------- tm1637 (modul 4 digit 7-segmen)
tm1637_mod = types.ModuleType("tm1637")
_TM_DIGITS = (0x3F, 0x06, 0x5B, 0x4F, 0x66, 0x6D, 0x7D, 0x07, 0x7F, 0x6F, 0x77, 0x7C, 0x39, 0x5E, 0x79, 0x71)
_TM_CHARS = {
    " ": 0x00, "-": 0x40, "_": 0x08, "*": 0x63, "a": 0x77, "b": 0x7C, "c": 0x39, "d": 0x5E, "e": 0x79, "f": 0x71,
    "g": 0x3D, "h": 0x76, "i": 0x06, "j": 0x1E, "l": 0x38, "n": 0x54, "o": 0x3F, "p": 0x73, "q": 0x67, "r": 0x50,
    "s": 0x6D, "t": 0x78, "u": 0x3E, "y": 0x6E,
}


class TM1637:
    """API sama dengan raspberrypi-tm1637 (pustaka tm1637). CLK dan DIO dikendalikan bit demi bit."""

    def __init__(self, clk, dio, brightness=7):
        self.clk = _pin(clk)
        self.dio = _pin(dio)
        self._bright = brightness & 7
        rk_host.setup(self.clk, "output")
        rk_host.setup(self.dio, "output")
        rk_host.write(self.clk, 1)
        rk_host.write(self.dio, 1)

    def _delay(self):
        rk_host.sleep_us(10)

    def _start(self):
        rk_host.write(self.dio, 0)
        self._delay()

    def _stop(self):
        rk_host.write(self.dio, 0)
        self._delay()
        rk_host.write(self.clk, 1)
        self._delay()
        rk_host.write(self.dio, 1)
        self._delay()

    def _byte(self, b):
        for i in range(8):
            rk_host.write(self.clk, 0)
            rk_host.write(self.dio, (b >> i) & 1)
            self._delay()
            rk_host.write(self.clk, 1)
            self._delay()
        rk_host.write(self.clk, 0)
        rk_host.setup(self.dio, "input")
        self._delay()
        rk_host.write(self.clk, 1)
        self._delay()
        rk_host.write(self.clk, 0)
        rk_host.setup(self.dio, "output")
        rk_host.write(self.dio, 0)

    def _command(self, *data):
        self._start()
        for b in data:
            self._byte(b & 0xFF)
        self._stop()

    def brightness(self, val=None):
        if val is None:
            return self._bright
        if not 0 <= val <= 7:
            raise ValueError("Brightness out of range")
        self._bright = val
        self._command(0x88 | self._bright)

    def write(self, segments, pos=0):
        if not 0 <= pos <= 5:
            raise ValueError("Position out of range")
        self._command(0x40)
        self._command(0xC0 | pos, *segments)
        self._command(0x88 | self._bright)

    @staticmethod
    def encode_digit(digit):
        return _TM_DIGITS[digit & 0x0F]

    def encode_char(self, char):
        if char.isdigit():
            return _TM_DIGITS[int(char)]
        return _TM_CHARS.get(char.lower(), 0x00)

    def encode_string(self, string):
        return [self.encode_char(c) for c in string]

    def hex(self, val):
        self.write([self.encode_digit(int(c, 16)) for c in "{:04x}".format(val & 0xFFFF)])

    def number(self, num):
        num = max(-999, min(num, 9999))
        self.write(self.encode_string("{0: >4d}".format(num)))

    def numbers(self, num1, num2, colon=True):
        num1 = max(-9, min(num1, 99))
        num2 = max(-9, min(num2, 99))
        segments = self.encode_string("{0:0>2d}{1:0>2d}".format(num1, num2))
        if colon:
            segments[1] |= 0x80
        self.write(segments)

    def temperature(self, num):
        if num < -9:
            self.show("lo")
        elif num > 99:
            self.show("hi")
        else:
            self.write(self.encode_string("{0: >2d}".format(num)) + [0x63, 0x39])

    def show(self, string, colon=False):
        segments = self.encode_string(str(string)[:4].ljust(4))
        if colon and len(segments) > 1:
            segments[1] |= 0x80
        self.write(segments)


tm1637_mod.TM1637 = TM1637
sys.modules["tm1637"] = tm1637_mod

# ---------------------------------------------------------------- spidev + mfrc522
spidev_mod = types.ModuleType("spidev")


class SpiDev:
    """API sama dengan py-spidev. Bus 0 (SPI0); device 0 = CE0 (pin 24), 1 = CE1 (pin 26)."""

    def __init__(self, bus=None, device=None):
        self._dev = 0
        self.max_speed_hz = 500000
        self.mode = 0
        if bus is not None:
            self.open(bus, device or 0)

    def open(self, bus, device):
        self._dev = device

    def close(self):
        pass

    def xfer2(self, data, *args):
        back = rk_host.spi_xfer(self._dev, bytes(b & 0xFF for b in data).hex())
        return list(bytes.fromhex(back))

    xfer = xfer2
    xfer3 = xfer2

    def writebytes(self, data):
        self.xfer2(data)

    def readbytes(self, n):
        return self.xfer2([0] * n)


spidev_mod.SpiDev = SpiDev
sys.modules["spidev"] = spidev_mod

mfrc_mod = types.ModuleType("mfrc522")


class MFRC522:
    """API sama dengan pustaka mfrc522 (pimylifeup) untuk Raspberry Pi, lewat register SPI asli."""

    MAX_LEN = 16
    PCD_IDLE = 0x00
    PCD_AUTHENT = 0x0E
    PCD_TRANSCEIVE = 0x0C
    PCD_RESETPHASE = 0x0F
    PCD_CALCCRC = 0x03
    PICC_REQIDL = 0x26
    PICC_REQALL = 0x52
    PICC_ANTICOLL = 0x93
    PICC_SElECTTAG = 0x93
    PICC_AUTHENT1A = 0x60
    PICC_AUTHENT1B = 0x61
    PICC_READ = 0x30
    PICC_WRITE = 0xA0
    PICC_HALT = 0x50
    MI_OK = 0
    MI_NOTAGERR = 1
    MI_ERR = 2
    CommandReg = 0x01
    CommIEnReg = 0x02
    CommIrqReg = 0x04
    DivIrqReg = 0x05
    ErrorReg = 0x06
    Status2Reg = 0x08
    FIFODataReg = 0x09
    FIFOLevelReg = 0x0A
    ControlReg = 0x0C
    BitFramingReg = 0x0D
    ModeReg = 0x11
    TxControlReg = 0x14
    TxAutoReg = 0x15
    CRCResultRegM = 0x21
    CRCResultRegL = 0x22
    TModeReg = 0x2A
    TPrescalerReg = 0x2B
    TReloadRegH = 0x2C
    TReloadRegL = 0x2D

    def __init__(self, bus=0, device=0, spd=1000000, pin_mode=10, pin_rst=-1, debugLevel="WARNING"):
        self.spi = SpiDev()
        self.spi.open(bus, device)
        self.spi.max_speed_hz = spd
        mode = gpio.getmode()
        if mode is None:
            gpio.setmode(pin_mode)
            mode = pin_mode
        if pin_rst == -1:
            pin_rst = 15 if mode == 11 else 22  # BCM 22 / BOARD 15, sama dengan pustaka asli
        gpio.setup(pin_rst, gpio.OUT)
        gpio.output(pin_rst, 1)
        self.MFRC522_Init()

    def Write_MFRC522(self, addr, val):
        self.spi.xfer2([(addr << 1) & 0x7E, val])

    def Read_MFRC522(self, addr):
        return self.spi.xfer2([((addr << 1) & 0x7E) | 0x80, 0])[1]

    def Close_MFRC522(self):
        self.spi.close()

    def SetBitMask(self, reg, mask):
        self.Write_MFRC522(reg, self.Read_MFRC522(reg) | mask)

    def ClearBitMask(self, reg, mask):
        self.Write_MFRC522(reg, self.Read_MFRC522(reg) & (~mask))

    def AntennaOn(self):
        if ~(self.Read_MFRC522(self.TxControlReg) & 0x03):
            self.SetBitMask(self.TxControlReg, 0x03)

    def AntennaOff(self):
        self.ClearBitMask(self.TxControlReg, 0x03)

    def MFRC522_Reset(self):
        self.Write_MFRC522(self.CommandReg, self.PCD_RESETPHASE)

    def MFRC522_Init(self):
        self.MFRC522_Reset()
        self.Write_MFRC522(self.TModeReg, 0x8D)
        self.Write_MFRC522(self.TPrescalerReg, 0x3E)
        self.Write_MFRC522(self.TReloadRegL, 30)
        self.Write_MFRC522(self.TReloadRegH, 0)
        self.Write_MFRC522(self.TxAutoReg, 0x40)
        self.Write_MFRC522(self.ModeReg, 0x3D)
        self.AntennaOn()

    def MFRC522_ToCard(self, command, sendData):
        backData = []
        backLen = 0
        status = self.MI_ERR
        irqEn = 0x12 if command == self.PCD_AUTHENT else 0x77
        waitIRq = 0x10 if command == self.PCD_AUTHENT else 0x30
        self.Write_MFRC522(self.CommIEnReg, irqEn | 0x80)
        self.ClearBitMask(self.CommIrqReg, 0x80)
        self.SetBitMask(self.FIFOLevelReg, 0x80)
        self.Write_MFRC522(self.CommandReg, self.PCD_IDLE)
        for b in sendData:
            self.Write_MFRC522(self.FIFODataReg, b)
        self.Write_MFRC522(self.CommandReg, command)
        if command == self.PCD_TRANSCEIVE:
            self.SetBitMask(self.BitFramingReg, 0x80)
        i = 2000
        while True:
            n = self.Read_MFRC522(self.CommIrqReg)
            i -= 1
            if not ((i != 0) and not (n & 0x01) and not (n & waitIRq)):
                break
        self.ClearBitMask(self.BitFramingReg, 0x80)
        if i != 0:
            if (self.Read_MFRC522(self.ErrorReg) & 0x1B) == 0x00:
                status = self.MI_OK
                if n & irqEn & 0x01:
                    status = self.MI_NOTAGERR
                if command == self.PCD_TRANSCEIVE:
                    n = self.Read_MFRC522(self.FIFOLevelReg)
                    lastBits = self.Read_MFRC522(self.ControlReg) & 0x07
                    backLen = (n - 1) * 8 + lastBits if lastBits != 0 else n * 8
                    n = max(1, min(n, self.MAX_LEN))
                    backData = [self.Read_MFRC522(self.FIFODataReg) for _ in range(n)]
            else:
                status = self.MI_ERR
        return (status, backData, backLen)

    def MFRC522_Request(self, reqMode):
        self.Write_MFRC522(self.BitFramingReg, 0x07)
        (status, backData, backBits) = self.MFRC522_ToCard(self.PCD_TRANSCEIVE, [reqMode])
        if (status != self.MI_OK) | (backBits != 0x10):
            status = self.MI_ERR
        return (status, backBits)

    def MFRC522_Anticoll(self):
        self.Write_MFRC522(self.BitFramingReg, 0x00)
        (status, backData, backBits) = self.MFRC522_ToCard(self.PCD_TRANSCEIVE, [self.PICC_ANTICOLL, 0x20])
        if status == self.MI_OK:
            if len(backData) == 5:
                check = 0
                for b in backData[:4]:
                    check ^= b
                if check != backData[4]:
                    status = self.MI_ERR
            else:
                status = self.MI_ERR
        return (status, backData)

    def CalulateCRC(self, pIndata):
        self.ClearBitMask(self.DivIrqReg, 0x04)
        self.SetBitMask(self.FIFOLevelReg, 0x80)
        for b in pIndata:
            self.Write_MFRC522(self.FIFODataReg, b)
        self.Write_MFRC522(self.CommandReg, self.PCD_CALCCRC)
        i = 0xFF
        while True:
            n = self.Read_MFRC522(self.DivIrqReg)
            i -= 1
            if not ((i != 0) and not (n & 0x04)):
                break
        return [self.Read_MFRC522(self.CRCResultRegL), self.Read_MFRC522(self.CRCResultRegM)]

    def MFRC522_SelectTag(self, serNum):
        buf = [self.PICC_SElECTTAG, 0x70] + list(serNum[:5])
        buf += self.CalulateCRC(buf)
        (status, backData, backLen) = self.MFRC522_ToCard(self.PCD_TRANSCEIVE, buf)
        if status == self.MI_OK and backLen == 0x18:
            return backData[0]
        return 0

    def MFRC522_Auth(self, authMode, BlockAddr, Sectorkey, serNum):
        buf = [authMode, BlockAddr] + list(Sectorkey) + list(serNum[:4])
        (status, backData, backLen) = self.MFRC522_ToCard(self.PCD_AUTHENT, buf)
        return status

    def MFRC522_StopCrypto1(self):
        self.ClearBitMask(self.Status2Reg, 0x08)

    def MFRC522_Read(self, blockAddr):
        rk_host.unsupported("Membaca isi blok kartu (MFRC522_Read)")
        return None


def _uid_to_num(uid):
    n = 0
    for i in range(0, 5):
        n = n * 256 + uid[i]
    return n


class SimpleMFRC522:
    """API sama dengan mfrc522.SimpleMFRC522. Isi teks kartu belum disimulasikan: read() memberi teks kosong."""

    KEY = [0xFF, 0xFF, 0xFF, 0xFF, 0xFF, 0xFF]
    BLOCK_ADDRS = [8, 9, 10]

    def __init__(self):
        self.READER = MFRC522()

    def read_id_no_block(self):
        (status, TagType) = self.READER.MFRC522_Request(self.READER.PICC_REQIDL)
        if status != self.READER.MI_OK:
            return None
        (status, uid) = self.READER.MFRC522_Anticoll()
        if status != self.READER.MI_OK:
            return None
        return _uid_to_num(uid)

    def read_id(self):
        id = self.read_id_no_block()
        while not id:
            _sleep(0.05)
            id = self.read_id_no_block()
        return id

    def read_no_block(self):
        id = self.read_id_no_block()
        if not id:
            return None, None
        rk_host.unsupported("Isi teks kartu RFID (SimpleMFRC522.read)")
        return id, ""

    def read(self):
        id, text = self.read_no_block()
        while not id:
            _sleep(0.05)
            id, text = self.read_no_block()
        return id, text

    def write(self, text):
        rk_host.unsupported("Menulis ke kartu RFID (SimpleMFRC522.write)")
        id = self.read_id()
        return id, text[: len(self.BLOCK_ADDRS) * 16]

    def uid_to_num(self, uid):
        return _uid_to_num(uid)


mfrc_mod.MFRC522 = MFRC522
mfrc_mod.SimpleMFRC522 = SimpleMFRC522
sys.modules["mfrc522"] = mfrc_mod
