// Pembaca RFID RC522 lewat register SPI ATmega328P (8 MHz), tanpa pustaka
#define F_CPU 8000000UL
#include <avr/io.h>
#include <util/delay.h>
#include <stdbool.h>
#include <stdint.h>

// PB2 (pin 16) = SDA/SS, PB3 (pin 17) = MOSI, PB4 (pin 18) = MISO, PB5 (pin 19) = SCK
// PB1 (pin 15) = LED hijau, PB0 (pin 14) = LED merah. RST modul diikat ke 3.3V.

// Register MFRC522
#define COMMAND_REG     0x01
#define COM_IRQ_REG     0x04
#define ERROR_REG       0x06
#define FIFO_DATA_REG   0x09
#define FIFO_LEVEL_REG  0x0A
#define BIT_FRAMING_REG 0x0D
#define MODE_REG        0x11
#define TX_CONTROL_REG  0x14
#define TX_ASK_REG      0x15
#define T_MODE_REG      0x2A
#define T_PRESCALER_REG 0x2B
#define T_RELOAD_H_REG  0x2C
#define T_RELOAD_L_REG  0x2D
#define VERSION_REG     0x37
#define CMD_IDLE        0x00
#define CMD_TRANSCEIVE  0x0C
#define CMD_SOFT_RESET  0x0F

static const uint8_t KARTU_A[4] = {0x7A, 0x3F, 0x21, 0xC4};

static void spiMulai(void) {
  DDRB |= (1 << PB2) | (1 << PB3) | (1 << PB5);   // SS, MOSI, SCK keluaran
  PORTB |= (1 << PB2);                             // SS HIGH = modul tidak dipilih
  SPCR = (1 << SPE) | (1 << MSTR) | (1 << SPR0);   // master, mode 0, clock /16
}

static uint8_t spiKirim(uint8_t data) {
  SPDR = data;
  while (!(SPSR & (1 << SPIF))) {}
  return SPDR;
}

static void tulisReg(uint8_t reg, uint8_t nilai) {
  PORTB &= ~(1 << PB2);
  spiKirim(reg << 1);            // bit 7 = 0: tulis
  spiKirim(nilai);
  PORTB |= (1 << PB2);
}

static uint8_t bacaReg(uint8_t reg) {
  PORTB &= ~(1 << PB2);
  spiKirim(0x80 | (reg << 1));   // bit 7 = 1: baca
  uint8_t nilai = spiKirim(0);
  PORTB |= (1 << PB2);
  return nilai;
}

static void rc522Mulai(void) {
  tulisReg(COMMAND_REG, CMD_SOFT_RESET);
  _delay_ms(50);
  tulisReg(T_MODE_REG, 0x80);       // timer jalan otomatis, batas tunggu ±25 ms
  tulisReg(T_PRESCALER_REG, 0xA9);
  tulisReg(T_RELOAD_H_REG, 0x03);
  tulisReg(T_RELOAD_L_REG, 0xE8);
  tulisReg(TX_ASK_REG, 0x40);       // modulasi 100% ASK
  tulisReg(MODE_REG, 0x3D);         // CRC awal 0x6363
  tulisReg(TX_CONTROL_REG, bacaReg(TX_CONTROL_REG) | 0x03);   // antena menyala
}

// Kirim `n` byte ke kartu lewat FIFO lalu ambil jawabannya. Mengembalikan jumlah byte jawaban.
static uint8_t transceive(const uint8_t *kirim, uint8_t n, uint8_t bitAkhir, uint8_t *jawab) {
  tulisReg(COMMAND_REG, CMD_IDLE);
  tulisReg(COM_IRQ_REG, 0x7F);           // hapus semua tanda interupsi
  tulisReg(FIFO_LEVEL_REG, 0x80);        // kosongkan FIFO
  for (uint8_t i = 0; i < n; i++) tulisReg(FIFO_DATA_REG, kirim[i]);
  tulisReg(COMMAND_REG, CMD_TRANSCEIVE);
  tulisReg(BIT_FRAMING_REG, 0x80 | bitAkhir);   // StartSend
  uint8_t irq;
  do {
    irq = bacaReg(COM_IRQ_REG);
  } while (!(irq & 0x30) && !(irq & 0x01));     // RxIRq/IdleIRq atau TimerIRq
  tulisReg(BIT_FRAMING_REG, 0);
  if (!(irq & 0x30) || (bacaReg(ERROR_REG) & 0x13)) return 0;
  uint8_t jumlah = bacaReg(FIFO_LEVEL_REG);
  for (uint8_t i = 0; i < jumlah; i++) jawab[i] = bacaReg(FIFO_DATA_REG);
  return jumlah;
}

// REQA lalu antitabrakan: hasil 4 byte UID + 1 byte cek (BCC).
static bool bacaUid(uint8_t *uid) {
  uint8_t reqa = 0x26, buf[5];
  if (transceive(&reqa, 1, 7, buf) != 2) return false;   // REQA hanya 7 bit
  const uint8_t anticoll[2] = {0x93, 0x20};
  if (transceive(anticoll, 2, 0, buf) != 5) return false;
  if ((buf[0] ^ buf[1] ^ buf[2] ^ buf[3]) != buf[4]) return false;
  for (uint8_t i = 0; i < 4; i++) uid[i] = buf[i];
  return true;
}

static bool sama(const uint8_t *a, const uint8_t *b) {
  for (uint8_t i = 0; i < 4; i++) {
    if (a[i] != b[i]) return false;
  }
  return true;
}

int main(void) {
  DDRB |= (1 << PB0) | (1 << PB1);
  spiMulai();
  rc522Mulai();
  if (bacaReg(VERSION_REG) != 0x92) {
    // Modul tidak menjawab: LED merah menyala terus.
    PORTB |= (1 << PB0);
    while (1) {}
  }

  uint8_t uid[4];
  while (1) {
    if (bacaUid(uid)) {
      uint8_t led = sama(uid, KARTU_A) ? PB1 : PB0;
      PORTB |= (1 << led);
      _delay_ms(800);
      PORTB &= ~(1 << led);
      _delay_ms(400);
    }
    _delay_ms(50);
  }
}
