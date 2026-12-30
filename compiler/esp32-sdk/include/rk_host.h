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
/** WiFi.softAP(): board menjadi access point, langsung siap. */
RK_IMPORT(wifi_ap) void rk_wifi_ap(const char* p, size_t n);
/** Alamat IP board (STA atau AP) sebagai teks; hasil = panjang. */
RK_IMPORT(wifi_ip) int rk_wifi_ip(int ap, char* buf, size_t cap);
/** WebServer: daftar handler → nomor; next() → nomor handler untuk permintaan berikutnya atau -1. */
RK_IMPORT(http_route) int rk_http_route(const char* p, size_t n, int method);
RK_IMPORT(http_not_found) int rk_http_not_found(void);
RK_IMPORT(http_begin) void rk_http_begin(void);
RK_IMPORT(http_next) int rk_http_next(void);
/** Nilai argumen bernama; -1 bila tidak ada. */
RK_IMPORT(http_arg) int rk_http_arg(const char* p, size_t n, char* buf, size_t cap);
/** field 0 = nama, 1 = nilai argumen ke-i. */
RK_IMPORT(http_arg_at) int rk_http_arg_at(int i, int field, char* buf, size_t cap);
RK_IMPORT(http_arg_count) int rk_http_arg_count(void);
/** field 0 = uri; hasil = panjang. */
RK_IMPORT(http_info) int rk_http_info(int field, char* buf, size_t cap);
RK_IMPORT(http_method) int rk_http_method(void);
RK_IMPORT(http_header) void rk_http_header(const char* np, size_t nn, const char* vp, size_t vn);
RK_IMPORT(http_send) void rk_http_send(int code, const char* tp, size_t tn, const char* bp, size_t bn);
RK_IMPORT(http_done) void rk_http_done(void);
/** Preferences: handle dari pref_begin; type 0 = int, 1 = uint, 2 = float, 3 = bool. */
RK_IMPORT(pref_begin) int rk_pref_begin(const char* p, size_t n, int read_only);
RK_IMPORT(pref_end) void rk_pref_end(int h);
RK_IMPORT(pref_put_num) int rk_pref_put_num(int h, const char* kp, size_t kn, int type, double value, int bytes);
RK_IMPORT(pref_get_num) double rk_pref_get_num(int h, const char* kp, size_t kn, int type, double def);
RK_IMPORT(pref_put_str) int rk_pref_put_str(int h, const char* kp, size_t kn, const char* vp, size_t vn);
/** Hasil = panjang teks, -1 bila key tidak ada. */
RK_IMPORT(pref_get_str) int rk_pref_get_str(int h, const char* kp, size_t kn, char* buf, size_t cap);
RK_IMPORT(pref_is_key) int rk_pref_is_key(int h, const char* kp, size_t kn);
RK_IMPORT(pref_remove) int rk_pref_remove(int h, const char* kp, size_t kn);
RK_IMPORT(pref_clear) int rk_pref_clear(int h);
RK_IMPORT(pref_free) int rk_pref_free(void);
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
