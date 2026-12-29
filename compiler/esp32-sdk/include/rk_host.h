// Fungsi yang disediakan simulator di browser (modul "env" WebAssembly).
#pragma once
#include <stdint.h>
#include <stddef.h>

#define RK_IMPORT(name) __attribute__((import_module("env"), import_name(#name)))

extern "C" {
RK_IMPORT(pin_mode) void rk_pin_mode(int pin, int mode);
RK_IMPORT(pin_write) void rk_pin_write(int pin, int value);
RK_IMPORT(pin_read) int rk_pin_read(int pin);
RK_IMPORT(adc_read) int rk_adc_read(int pin);
/** duty dalam per sepuluh ribu periode; freq 0 = PWM mati. */
RK_IMPORT(pwm_set) void rk_pwm_set(int pin, double freq, double duty1e4);
RK_IMPORT(tone_set) void rk_tone_set(int pin, double freq);
RK_IMPORT(clock_us) double rk_clock_us(void);
RK_IMPORT(sleep_us) void rk_sleep_us(double us);
RK_IMPORT(pulse_in) double rk_pulse_in(int pin, int level, double timeout_us);
RK_IMPORT(rand_u32) uint32_t rk_rand_u32(void);
RK_IMPORT(serial_write) void rk_serial_write(const char* p, size_t n);
RK_IMPORT(serial_avail) int rk_serial_avail(void);
RK_IMPORT(serial_read) int rk_serial_read(void);
RK_IMPORT(bt_begin) void rk_bt_begin(const char* p, size_t n);
RK_IMPORT(bt_write) void rk_bt_write(const char* p, size_t n);
RK_IMPORT(bt_avail) int rk_bt_avail(void);
RK_IMPORT(bt_read) int rk_bt_read(void);
RK_IMPORT(wifi_begin) void rk_wifi_begin(const char* p, size_t n);
RK_IMPORT(wifi_status) int rk_wifi_status(void);
RK_IMPORT(tg_send) int rk_tg_send(const char* chat, size_t chat_n, const char* text, size_t text_n);
RK_IMPORT(tg_poll) int rk_tg_poll(void);
/** field: 0 = teks, 1 = chat_id, 2 = nama pengirim. Mengembalikan panjang. */
RK_IMPORT(tg_read) int rk_tg_read(int field, char* buf, size_t cap);
RK_IMPORT(tg_pop) void rk_tg_pop(void);
RK_IMPORT(unsupported) void rk_unsupported(const char* p, size_t n);
/** Satu transaksi tulis I2C. 0 = berhasil, 2 = alamat tidak menjawab (NACK). */
RK_IMPORT(i2c_write) int rk_i2c_write(int sda, int scl, int addr, const uint8_t* p, size_t n);
/** Membaca n byte dari perangkat I2C; hasil = banyak byte (0 bila alamat tidak menjawab). */
RK_IMPORT(i2c_read) int rk_i2c_read(int sda, int scl, int addr, uint8_t* p, size_t n);
/** Satu byte SPI (mode 0, MSB dulu) lewat pin SCK/MOSI/MISO; hasil = byte dari MISO (0 bila tidak ada perangkat). */
RK_IMPORT(spi_transfer) int rk_spi_transfer(int sck, int mosi, int miso, int byte);
/** DHT: field 0 = suhu °C, 1 = kelembapan %. NAN bila sensor tidak menjawab. */
RK_IMPORT(dht_read) double rk_dht_read(int pin, int field);
/** DS18B20: field 0 = jumlah probe di pin, 1 = suhu °C (NAN bila tidak menjawab). */
RK_IMPORT(ds18b20) double rk_ds18b20(int pin, int field);
/** UART2 (Serial2, GPIO16 RX / GPIO17 TX). */
RK_IMPORT(uart2_write) void rk_uart2_write(const char* p, size_t n);
RK_IMPORT(uart2_avail) int rk_uart2_avail(void);
RK_IMPORT(uart2_read) int rk_uart2_read(void);
}
