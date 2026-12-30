#include <Adafruit_VL53L0X.h>
#include <Adafruit_MPU6050.h>
Adafruit_VL53L0X lox;
Adafruit_MPU6050 mpu;
void setup() {
  Serial.begin(115200);
  Serial.println(lox.begin());
  Serial.println(mpu.begin());
  mpu.setAccelerometerRange(MPU6050_RANGE_8_G);
  VL53L0X_RangingMeasurementData_t m; lox.rangingTest(&m, false);
  Serial.print(m.RangeStatus); Serial.print(' '); Serial.println(m.RangeMilliMeter);
  sensors_event_t a, g, t; mpu.getEvent(&a, &g, &t);
  Serial.println(a.acceleration.x); Serial.println(a.acceleration.z);
}
void loop() {}
