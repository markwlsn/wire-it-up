#include <SPI.h>
#include <Adafruit_MCP3008.h>
#include <EEPROM.h>
Adafruit_MCP3008 adc;
void setup() {
  Serial.begin(9600);
  pinMode(9, OUTPUT); digitalWrite(9, LOW); pinMode(10, OUTPUT); digitalWrite(10, HIGH);
  SPI.begin(); SPI.transfer(0xA5); digitalWrite(9, HIGH);
  adc.begin(10);
  Serial.println(adc.readADC(2));
  float f = 2.5; EEPROM.put(10, f); EEPROM.write(3, 77);
  f = 0; EEPROM.get(10, f); Serial.println(f); Serial.println(EEPROM.read(3));
}
void loop() {}
