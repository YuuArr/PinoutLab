// MFRC522 versi Rangkai. Urutan register mengikuti datasheet NXP MFRC522 dan pustaka MFRC522 1.4.
#include "MFRC522.h"

static const SPISettings RK_SPI_SETTINGS(MFRC522_SPICLOCK, MSBFIRST, SPI_MODE0);

MFRC522::MFRC522() : MFRC522(SS, UNUSED_PIN) {}
MFRC522::MFRC522(byte resetPowerDownPin) : MFRC522(SS, resetPowerDownPin) {}
MFRC522::MFRC522(byte chipSelectPin, byte resetPowerDownPin) : _chipSelectPin(chipSelectPin), _resetPowerDownPin(resetPowerDownPin) {
  uid.size = 0;
  uid.sak = 0;
}

void MFRC522::PCD_WriteRegister(PCD_Register reg, byte value) {
  SPI.beginTransaction(RK_SPI_SETTINGS);
  digitalWrite(_chipSelectPin, LOW);
  SPI.transfer(reg);  // bit 7 = 0: tulis
  SPI.transfer(value);
  digitalWrite(_chipSelectPin, HIGH);
  SPI.endTransaction();
}

void MFRC522::PCD_WriteRegister(PCD_Register reg, byte count, byte *values) {
  SPI.beginTransaction(RK_SPI_SETTINGS);
  digitalWrite(_chipSelectPin, LOW);
  SPI.transfer(reg);
  for (byte i = 0; i < count; i++) SPI.transfer(values[i]);
  digitalWrite(_chipSelectPin, HIGH);
  SPI.endTransaction();
}

byte MFRC522::PCD_ReadRegister(PCD_Register reg) {
  SPI.beginTransaction(RK_SPI_SETTINGS);
  digitalWrite(_chipSelectPin, LOW);
  SPI.transfer(0x80 | reg);  // bit 7 = 1: baca
  byte value = SPI.transfer(0);
  digitalWrite(_chipSelectPin, HIGH);
  SPI.endTransaction();
  return value;
}

void MFRC522::PCD_SetRegisterBitMask(PCD_Register reg, byte mask) {
  PCD_WriteRegister(reg, PCD_ReadRegister(reg) | mask);
}

void MFRC522::PCD_ClearRegisterBitMask(PCD_Register reg, byte mask) {
  PCD_WriteRegister(reg, PCD_ReadRegister(reg) & (~mask));
}

MFRC522::StatusCode MFRC522::PCD_CalculateCRC(byte *data, byte length, byte *result) {
  PCD_WriteRegister(CommandReg, PCD_Idle);
  PCD_WriteRegister(DivIrqReg, 0x04);
  PCD_WriteRegister(FIFOLevelReg, 0x80);
  PCD_WriteRegister(FIFODataReg, length, data);
  PCD_WriteRegister(CommandReg, PCD_CalcCRC);
  const unsigned long deadline = millis() + 89;
  do {
    if (PCD_ReadRegister(DivIrqReg) & 0x04) {
      PCD_WriteRegister(CommandReg, PCD_Idle);
      result[0] = PCD_ReadRegister(CRCResultRegL);
      result[1] = PCD_ReadRegister(CRCResultRegH);
      return STATUS_OK;
    }
    yield();
  } while ((long)(millis() - deadline) < 0);
  return STATUS_TIMEOUT;
}

void MFRC522::PCD_Init() {
  pinMode(_chipSelectPin, OUTPUT);
  digitalWrite(_chipSelectPin, HIGH);
  bool hardReset = false;
  if (_resetPowerDownPin != UNUSED_PIN) {
    pinMode(_resetPowerDownPin, OUTPUT);
    digitalWrite(_resetPowerDownPin, LOW);
    delayMicroseconds(2);
    digitalWrite(_resetPowerDownPin, HIGH);
    delay(50);
    hardReset = true;
  }
  if (!hardReset) PCD_Reset();
  PCD_WriteRegister(TxModeReg, 0x00);
  PCD_WriteRegister(RxModeReg, 0x00);
  PCD_WriteRegister(ModWidthReg, 0x26);
  // Timer 25 µs per tik, batas waktu 25 ms untuk jawaban kartu.
  PCD_WriteRegister(TModeReg, 0x80);
  PCD_WriteRegister(TPrescalerReg, 0xA9);
  PCD_WriteRegister(TReloadRegH, 0x03);
  PCD_WriteRegister(TReloadRegL, 0xE8);
  PCD_WriteRegister(TxASKReg, 0x40);
  PCD_WriteRegister(ModeReg, 0x3D);
  PCD_AntennaOn();
}

void MFRC522::PCD_Init(byte resetPowerDownPin) {
  PCD_Init(SS, resetPowerDownPin);
}

void MFRC522::PCD_Init(byte chipSelectPin, byte resetPowerDownPin) {
  _chipSelectPin = chipSelectPin;
  _resetPowerDownPin = resetPowerDownPin;
  PCD_Init();
}

void MFRC522::PCD_Reset() {
  PCD_WriteRegister(CommandReg, PCD_SoftReset);
  byte count = 0;
  do {
    delay(50);
  } while ((PCD_ReadRegister(CommandReg) & (1 << 4)) && (++count) < 3);
}

void MFRC522::PCD_AntennaOn() {
  byte value = PCD_ReadRegister(TxControlReg);
  if ((value & 0x03) != 0x03) PCD_WriteRegister(TxControlReg, value | 0x03);
}

void MFRC522::PCD_AntennaOff() {
  PCD_ClearRegisterBitMask(TxControlReg, 0x03);
}

byte MFRC522::PCD_GetAntennaGain() {
  return PCD_ReadRegister(RFCfgReg) & (0x07 << 4);
}

void MFRC522::PCD_SetAntennaGain(byte mask) {
  if (PCD_GetAntennaGain() != mask) {
    PCD_ClearRegisterBitMask(RFCfgReg, (0x07 << 4));
    PCD_SetRegisterBitMask(RFCfgReg, mask & (0x07 << 4));
  }
}

bool MFRC522::PCD_PerformSelfTest() {
  // Uji diri penuh belum disimulasikan: cukup memastikan chip menjawab dengan versi yang dikenal.
  byte v = PCD_ReadRegister(VersionReg);
  return v == 0x91 || v == 0x92 || v == 0x88;
}

void MFRC522::PCD_DumpVersionToSerial() {
  byte v = PCD_ReadRegister(VersionReg);
  Serial.print("Firmware Version: 0x");
  Serial.print(v, HEX);
  if (v == 0x88) Serial.println(" = (clone)");
  else if (v == 0x90) Serial.println(" = v0.0");
  else if (v == 0x91) Serial.println(" = v1.0");
  else if (v == 0x92) Serial.println(" = v2.0");
  else if (v == 0x12) Serial.println(" = counterfeit chip");
  else Serial.println(" = (unknown)");
  if (v == 0x00 || v == 0xFF) Serial.println("WARNING: Communication failure, is the MFRC522 properly connected?");
}

MFRC522::StatusCode MFRC522::PCD_TransceiveData(byte *sendData, byte sendLen, byte *backData, byte *backLen, byte *validBits, byte rxAlign, bool checkCRC) {
  return PCD_CommunicateWithPICC(PCD_Transceive, 0x30, sendData, sendLen, backData, backLen, validBits, rxAlign, checkCRC);
}

MFRC522::StatusCode MFRC522::PCD_CommunicateWithPICC(byte command, byte waitIRq, byte *sendData, byte sendLen, byte *backData, byte *backLen, byte *validBits, byte rxAlign, bool checkCRC) {
  byte txLastBits = validBits ? *validBits : 0;
  byte bitFraming = (rxAlign << 4) + txLastBits;
  PCD_WriteRegister(CommandReg, PCD_Idle);
  PCD_WriteRegister(ComIrqReg, 0x7F);
  PCD_WriteRegister(FIFOLevelReg, 0x80);
  PCD_WriteRegister(FIFODataReg, sendLen, sendData);
  PCD_WriteRegister(BitFramingReg, bitFraming);
  PCD_WriteRegister(CommandReg, command);
  if (command == PCD_Transceive) PCD_SetRegisterBitMask(BitFramingReg, 0x80);

  const unsigned long deadline = millis() + 36;
  bool completed = false;
  do {
    byte n = PCD_ReadRegister(ComIrqReg);
    if (n & waitIRq) {
      completed = true;
      break;
    }
    if (n & 0x01) return STATUS_TIMEOUT;
    yield();
  } while ((long)(millis() - deadline) < 0);
  if (!completed) return STATUS_TIMEOUT;

  byte errorRegValue = PCD_ReadRegister(ErrorReg);
  if (errorRegValue & 0x13) return STATUS_ERROR;

  byte _validBits = 0;
  if (backData && backLen) {
    byte n = PCD_ReadRegister(FIFOLevelReg);
    if (n > *backLen) return STATUS_NO_ROOM;
    *backLen = n;
    for (byte i = 0; i < n; i++) backData[i] = PCD_ReadRegister(FIFODataReg);
    _validBits = PCD_ReadRegister(ControlReg) & 0x07;
    if (validBits) *validBits = _validBits;
  }
  if (errorRegValue & 0x08) return STATUS_COLLISION;

  if (backData && backLen && checkCRC) {
    if (*backLen == 1 && _validBits == 4) return STATUS_MIFARE_NACK;
    if (*backLen < 2 || _validBits != 0) return STATUS_CRC_WRONG;
    byte controlBuffer[2];
    StatusCode status = PCD_CalculateCRC(&backData[0], *backLen - 2, &controlBuffer[0]);
    if (status != STATUS_OK) return status;
    if ((backData[*backLen - 2] != controlBuffer[0]) || (backData[*backLen - 1] != controlBuffer[1])) return STATUS_CRC_WRONG;
  }
  return STATUS_OK;
}

MFRC522::StatusCode MFRC522::PICC_RequestA(byte *bufferATQA, byte *bufferSize) {
  return PICC_REQA_or_WUPA(PICC_CMD_REQA, bufferATQA, bufferSize);
}

MFRC522::StatusCode MFRC522::PICC_WakeupA(byte *bufferATQA, byte *bufferSize) {
  return PICC_REQA_or_WUPA(PICC_CMD_WUPA, bufferATQA, bufferSize);
}

MFRC522::StatusCode MFRC522::PICC_REQA_or_WUPA(byte command, byte *bufferATQA, byte *bufferSize) {
  if (bufferATQA == nullptr || *bufferSize < 2) return STATUS_NO_ROOM;
  PCD_ClearRegisterBitMask(CollReg, 0x80);
  byte validBits = 7;  // REQA/WUPA hanya 7 bit
  StatusCode status = PCD_TransceiveData(&command, 1, bufferATQA, bufferSize, &validBits);
  if (status != STATUS_OK) return status;
  if (*bufferSize != 2 || validBits != 0) return STATUS_ERROR;
  return STATUS_OK;
}

MFRC522::StatusCode MFRC522::PICC_Select(Uid *uid, byte validBits) {
  (void)validBits;
  // Kartu UID 4 byte (MIFARE Classic 1K): cukup satu tingkat cascade.
  byte buffer[9];
  byte backLen = 5;
  byte rxBits = 0;
  PCD_ClearRegisterBitMask(CollReg, 0x80);
  buffer[0] = PICC_CMD_SEL_CL1;
  buffer[1] = 0x20;  // NVB: 2 byte dikirim, minta seluruh UID
  StatusCode status = PCD_TransceiveData(buffer, 2, &buffer[2], &backLen, &rxBits);
  if (status != STATUS_OK) return status;
  if (backLen != 5 || (buffer[2] ^ buffer[3] ^ buffer[4] ^ buffer[5]) != buffer[6]) return STATUS_ERROR;

  buffer[1] = 0x70;  // NVB: 7 byte, pilih kartu ini
  status = PCD_CalculateCRC(buffer, 7, &buffer[7]);
  if (status != STATUS_OK) return status;
  byte sak[3];
  byte sakLen = 3;
  rxBits = 0;
  status = PCD_TransceiveData(buffer, 9, sak, &sakLen, &rxBits);
  if (status != STATUS_OK) return status;
  if (sakLen != 3 || rxBits != 0) return STATUS_ERROR;
  byte crc[2];
  status = PCD_CalculateCRC(sak, 1, crc);
  if (status != STATUS_OK) return status;
  if (crc[0] != sak[1] || crc[1] != sak[2]) return STATUS_CRC_WRONG;

  for (byte i = 0; i < 4; i++) uid->uidByte[i] = buffer[2 + i];
  uid->size = 4;
  uid->sak = sak[0];
  return STATUS_OK;
}

MFRC522::StatusCode MFRC522::PICC_HaltA() {
  byte buffer[4];
  buffer[0] = PICC_CMD_HLTA;
  buffer[1] = 0;
  StatusCode result = PCD_CalculateCRC(buffer, 2, &buffer[2]);
  if (result != STATUS_OK) return result;
  // Kartu yang berhenti tidak menjawab: habis waktu berarti berhasil.
  result = PCD_TransceiveData(buffer, sizeof(buffer), nullptr, 0);
  if (result == STATUS_TIMEOUT) return STATUS_OK;
  if (result == STATUS_OK) return STATUS_ERROR;
  return result;
}

MFRC522::StatusCode MFRC522::PCD_Authenticate(byte command, byte blockAddr, MIFARE_Key *key, Uid *uid) {
  byte sendData[12];
  sendData[0] = command;
  sendData[1] = blockAddr;
  for (byte i = 0; i < 6; i++) sendData[2 + i] = key->keyByte[i];
  for (byte i = 0; i < 4; i++) sendData[8 + i] = uid->uidByte[i];
  return PCD_CommunicateWithPICC(PCD_MFAuthent, 0x10, &sendData[0], sizeof(sendData));
}

void MFRC522::PCD_StopCrypto1() {
  PCD_ClearRegisterBitMask(Status2Reg, 0x08);
}

MFRC522::StatusCode MFRC522::MIFARE_Read(byte blockAddr, byte *buffer, byte *bufferSize) {
  if (buffer == nullptr || *bufferSize < 18) return STATUS_NO_ROOM;
  buffer[0] = PICC_CMD_MF_READ;
  buffer[1] = blockAddr;
  StatusCode result = PCD_CalculateCRC(buffer, 2, &buffer[2]);
  if (result != STATUS_OK) return result;
  return PCD_TransceiveData(buffer, 4, buffer, bufferSize, nullptr, 0, true);
}

MFRC522::StatusCode MFRC522::MIFARE_Write(byte blockAddr, byte *buffer, byte bufferSize) {
  (void)blockAddr;
  if (buffer == nullptr || bufferSize < 16) return STATUS_INVALID;
  return STATUS_TIMEOUT;
}

MFRC522::PICC_Type MFRC522::PICC_GetType(byte sak) {
  sak &= 0x7F;
  switch (sak) {
    case 0x04: return PICC_TYPE_NOT_COMPLETE;
    case 0x09: return PICC_TYPE_MIFARE_MINI;
    case 0x08: return PICC_TYPE_MIFARE_1K;
    case 0x18: return PICC_TYPE_MIFARE_4K;
    case 0x00: return PICC_TYPE_MIFARE_UL;
    case 0x10:
    case 0x11: return PICC_TYPE_MIFARE_PLUS;
    case 0x01: return PICC_TYPE_TNP3XXX;
    case 0x20: return PICC_TYPE_ISO_14443_4;
    case 0x40: return PICC_TYPE_ISO_18092;
    default: return PICC_TYPE_UNKNOWN;
  }
}

const char *MFRC522::PICC_GetTypeName(PICC_Type piccType) {
  switch (piccType) {
    case PICC_TYPE_ISO_14443_4: return "PICC compliant with ISO/IEC 14443-4";
    case PICC_TYPE_ISO_18092: return "PICC compliant with ISO/IEC 18092 (NFC)";
    case PICC_TYPE_MIFARE_MINI: return "MIFARE Mini, 320 bytes";
    case PICC_TYPE_MIFARE_1K: return "MIFARE 1KB";
    case PICC_TYPE_MIFARE_4K: return "MIFARE 4KB";
    case PICC_TYPE_MIFARE_UL: return "MIFARE Ultralight or Ultralight C";
    case PICC_TYPE_MIFARE_PLUS: return "MIFARE Plus";
    case PICC_TYPE_MIFARE_DESFIRE: return "MIFARE DESFire";
    case PICC_TYPE_TNP3XXX: return "MIFARE TNP3XXX";
    case PICC_TYPE_NOT_COMPLETE: return "SAK indicates UID is not complete.";
    default: return "Unknown type";
  }
}

const char *MFRC522::GetStatusCodeName(StatusCode code) {
  switch (code) {
    case STATUS_OK: return "Success.";
    case STATUS_ERROR: return "Error in communication.";
    case STATUS_COLLISION: return "Collision detected.";
    case STATUS_TIMEOUT: return "Timeout in communication.";
    case STATUS_NO_ROOM: return "A buffer is not big enough.";
    case STATUS_INTERNAL_ERROR: return "Internal error in the code. Should not happen.";
    case STATUS_INVALID: return "Invalid argument.";
    case STATUS_CRC_WRONG: return "The CRC_A does not match.";
    case STATUS_MIFARE_NACK: return "A MIFARE PICC responded with NAK.";
    default: return "Unknown error";
  }
}

void MFRC522::PICC_DumpDetailsToSerial(Uid *uid) {
  Serial.print("Card UID:");
  for (byte i = 0; i < uid->size; i++) {
    Serial.print(uid->uidByte[i] < 0x10 ? " 0" : " ");
    Serial.print(uid->uidByte[i], HEX);
  }
  Serial.println();
  Serial.print("Card SAK: ");
  if (uid->sak < 0x10) Serial.print("0");
  Serial.println(uid->sak, HEX);
  Serial.print("PICC type: ");
  Serial.println(PICC_GetTypeName(PICC_GetType(uid->sak)));
}

void MFRC522::PICC_DumpToSerial(Uid *uid) {
  // Isi sektor kartu belum disimulasikan: tampilkan rincian kartu lalu hentikan kartu.
  PICC_DumpDetailsToSerial(uid);
  PICC_HaltA();
}

bool MFRC522::PICC_IsNewCardPresent() {
  byte bufferATQA[2];
  byte bufferSize = sizeof(bufferATQA);
  PCD_WriteRegister(TxModeReg, 0x00);
  PCD_WriteRegister(RxModeReg, 0x00);
  PCD_WriteRegister(ModWidthReg, 0x26);
  StatusCode result = PICC_RequestA(bufferATQA, &bufferSize);
  return (result == STATUS_OK || result == STATUS_COLLISION);
}

bool MFRC522::PICC_ReadCardSerial() {
  return PICC_Select(&uid) == STATUS_OK;
}
