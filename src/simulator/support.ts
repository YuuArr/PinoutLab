/** Daftar API yang didukung simulator, per board. Dipakai halaman /simulator/dukungan/. */
export interface SupportGroup {
  title: string;
  items: string[];
}

export interface BoardSupport {
  board: string;
  engine: string;
  groups: SupportGroup[];
  limits: string[];
}

export const SUPPORT: BoardSupport[] = [
  {
    board: 'ESP32 DevKit V1',
    engine: 'Kode C++ dikompilasi ke WebAssembly dengan SDK Arduino-ESP32 tiruan. Waktu berjalan sesuai jam nyata.',
    groups: [
      { title: 'Dasar', items: ['pinMode (INPUT, OUTPUT, INPUT_PULLUP, INPUT_PULLDOWN)', 'digitalWrite, digitalRead', 'analogRead (12 bit, 0–4095, 3.3 V)', 'analogWrite', 'delay, delayMicroseconds, millis, micros', 'pulseIn', 'tone, noTone', 'map, constrain, random'] },
      { title: 'PWM (LEDC)', items: ['ledcSetup, ledcAttachPin, ledcWrite (Arduino-ESP32 2.x)', 'ledcAttach, ledcWrite (Arduino-ESP32 3.x)'] },
      { title: 'Library', items: ['Serial (print, println, printf, available, read)', 'BluetoothSerial → HP virtual', 'WiFi.begin, WiFi.status (tersambung ± 1,5 detik)', 'WiFiClientSecure (setInsecure)', 'UniversalTelegramBot (sendMessage, getUpdates) → Telegram virtual', 'ESP32Servo (attach, write, writeMicroseconds)', 'String'] },
    ],
    limits: ['Library lain di luar daftar #include di atas ditolak saat kompilasi.', 'Interrupt (attachInterrupt), FreeRTOS task, dan deep sleep belum didukung.', 'GPIO34, 35, 36 (VP), dan 39 (VN) hanya input, seperti di chip asli.'],
  },
  {
    board: 'Arduino Uno R3',
    engine: 'HEX asli dari avr-gcc dan core Arduino AVR 1.8.6, dijalankan emulator ATmega328P (avr8js) pada 16 MHz.',
    groups: [
      { title: 'Dasar', items: ['Semua fungsi core Arduino AVR (pinMode, digitalWrite, analogRead 10 bit, analogWrite di pin ~3, 5, 6, 9, 10, 11, delay, millis, pulseIn, tone)'] },
      { title: 'Library', items: ['Serial (USART0)', 'Servo 1.2.2'] },
    ],
    limits: ['Hanya #include <Arduino.h> dan <Servo.h>.', 'I2C (Wire) dan SPI belum tersambung ke komponen virtual.'],
  },
  {
    board: 'ATmega328P (DIP-28)',
    engine: 'C murni dengan avr-gcc, F_CPU 8 MHz (osilator internal), dijalankan avr8js.',
    groups: [
      { title: 'Header', items: ['avr/io.h (DDRx, PORTx, PINx, register timer dan ADC)', 'util/delay.h (_delay_ms, _delay_us)', 'avr/interrupt.h', 'stdint.h, stdbool.h'] },
    ],
    limits: ['Chip hanya berjalan bila VCC (pin 7) mendapat 5V dan GND (pin 8) tersambung.', 'Inline assembly (asm) ditolak demi keamanan server.'],
  },
  {
    board: 'Raspberry Pi 4 Model B',
    engine: 'Python 3 (Pyodide) di browser, tanpa server. Dimuat ± 10 MB sekali, lalu disimpan cache browser.',
    groups: [
      { title: 'RPi.GPIO', items: ['setmode (BCM, BOARD), setup (OUT, IN, PUD_UP, PUD_DOWN, initial)', 'output, input, cleanup', 'PWM (start, ChangeDutyCycle, ChangeFrequency, stop)'] },
      { title: 'gpiozero', items: ['LED (on, off, toggle, blink, value, is_lit)', 'PWMLED (value 0–1)', 'Button (is_pressed, when_pressed, when_released, wait_for_press)', 'Buzzer'] },
      { title: 'Lainnya', items: ['time.sleep, time.time', 'signal.pause', 'print → terminal (Serial Monitor)', 'pustaka standar Python'] },
    ],
    limits: ['GPIO.add_event_detect belum didukung; gunakan polling GPIO.input() di dalam loop.', 'Paket pip (numpy, requests, dll.) belum tersedia.'],
  },
];

export const COMPONENTS = [
  'LED 5 mm (menyala sesuai arus; kecerahan mengikuti PWM)',
  'Resistor (dihitung sebagai hambatan seri)',
  'Tombol tekan 6 mm (tahan klik atau Spasi)',
  'Buzzer aktif',
  'Potensiometer (slider 0–100%)',
  'HC-SR04 (slider jarak 2–400 cm; tanpa pantulan = 38 ms)',
  'Servo SG90 (500–2400 µs = 0–180°)',
  'Driver motor L298N + motor TT (butuh catu 12V dan ground bersama)',
  'Baterai 2×18650, modul catu 5V, jalur daya breadboard',
];
