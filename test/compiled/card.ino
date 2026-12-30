#include <SPI.h>
#include <MFRC522.h>
MFRC522 r(10, 9);
MFRC522::MIFARE_Key key;
void setup() { Serial.begin(9600); SPI.begin(); r.PCD_Init(); for (byte i = 0; i < 6; i++) key.keyByte[i] = 0xFF; }
void loop() {
  if (!r.PICC_IsNewCardPresent() || !r.PICC_ReadCardSerial()) return;
  Serial.print("Card ");
  for (byte i = 0; i < r.uid.size; i++) Serial.print(r.uid.uidByte[i], HEX);
  Serial.print(' ');
  Serial.println(r.PICC_GetTypeName(r.PICC_GetType(r.uid.sak)));
  if (r.PCD_Authenticate(MFRC522::PICC_CMD_MF_AUTH_KEY_A, 4, &key, &r.uid) != MFRC522::STATUS_OK) Serial.println("no key");
  byte b[18] = "Mark 1234567890", n = 18;
  Serial.println(r.GetStatusCodeName(r.MIFARE_Write(4, b, 16)));
  byte c[18];
  Serial.println(r.GetStatusCodeName(r.MIFARE_Read(4, c, &n)));
  Serial.println((char *)c);
  r.PICC_HaltA();
  r.PCD_StopCrypto1();
}
