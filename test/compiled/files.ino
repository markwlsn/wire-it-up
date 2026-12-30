#include <SPI.h>
#include <SD.h>
void setup() {
  Serial.begin(9600);
  Serial.println(SD.begin(10));
  File f = SD.open("OLD.TXT");
  while (f.available()) Serial.write(f.read());
  f.close();
  SD.remove("GONE.TXT");
  SD.mkdir("LOGS");
  f = SD.open("LOGS/DAY1.CSV", FILE_WRITE);
  for (int i = 0; i < 300; i++) { f.print(i); f.print(','); f.println((long)i * i); }
  f.close();
  f = SD.open("LOGS/DAY1.CSV");
  Serial.println(f.size());
  f.close();
  Serial.println("done");
}
void loop() {}
