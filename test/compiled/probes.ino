#include <OneWire.h>
#include <DallasTemperature.h>
#include <DHT.h>
OneWire wire(2);
DallasTemperature t(&wire);
DHT d(4, DHT22);
void setup() {
  Serial.begin(9600);
  t.begin(); d.begin();
  Serial.println(t.getDeviceCount());
  t.requestTemperatures();
  Serial.println(t.getTempCByIndex(0));
  Serial.println(t.getTempCByIndex(1));
  delay(1000);
  Serial.println(d.readTemperature()); Serial.println(d.readHumidity());
}
void loop() {}
