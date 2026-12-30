package main

import (
	"archive/tar"
	"archive/zip"
	"bytes"
	"compress/gzip"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"
)

func call(h http.Handler, method, path, origin, key, host, body string) *httptest.ResponseRecorder {
	r := httptest.NewRequest(method, "http://"+host+path, strings.NewReader(body))
	if origin != "" {
		r.Header.Set("Origin", origin)
	}
	if key != "" {
		r.Header.Set("X-Key", key)
	}
	w := httptest.NewRecorder()
	h.ServeHTTP(w, r)
	return w
}

func TestWhoMayUseIt(t *testing.T) {
	h := newServer(&arduino{say: func(string) {}}, "secret", home+"/")
	for _, c := range []struct {
		name, method, path, origin, key, host string
		want                                  int
	}{
		{"the page with its key", "GET", "/hello", home, "secret", "127.0.0.1:8437", 200},
		{"a copy opened as a file", "GET", "/hello", "null", "secret", "localhost:8437", 200},
		{"the browser asks first", "OPTIONS", "/compile", home, "", "127.0.0.1:8437", 204},
		{"no key", "GET", "/hello", home, "", "127.0.0.1:8437", 401},
		{"a wrong key", "GET", "/hello", home, "secret2", "127.0.0.1:8437", 401},
		{"another site", "GET", "/hello", "https://example.com", "secret", "127.0.0.1:8437", 403},
		{"another site that asks first", "OPTIONS", "/compile", "https://example.com", "", "127.0.0.1:8437", 403},
		{"a name that only looks right", "GET", "/hello", home + ".example.com", "secret", "127.0.0.1:8437", 403},
		{"a program without a page", "GET", "/hello", "", "secret", "127.0.0.1:8437", 403},
		{"another name for this computer", "GET", "/hello", home, "secret", "evil.example:8437", 403},
		{"something it can't do", "GET", "/files", home, "secret", "127.0.0.1:8437", 404},
	} {
		if got := call(h, c.method, c.path, c.origin, c.key, c.host, "").Code; got != c.want {
			t.Errorf("%s: got %d, want %d", c.name, got, c.want)
		}
	}
}

func TestReadResult(t *testing.T) {
	good := readResult([]byte(`{"success":true,"builder_result":{"executable_sections_size":[{"name":"text","size":924,"max_size":32256},{"name":"data","size":9,"max_size":2048}]}}`))
	if !good.OK || good.Flash != 924 || good.RAM != 9 {
		t.Errorf("sizes: %+v", good)
	}
	bad := readResult([]byte(`{"success":false,"compiler_err":"x","builder_result":{"diagnostics":[{"severity":"ERROR","message":"'foo' was not declared in this scope","file":"/tmp/sketch/sketch.ino","line":7},{"severity":"WARNING","message":"no","file":"/tmp/sketch/sketch.ino","line":2}]}}`))
	if bad.OK || len(bad.Problems) != 1 || bad.Problems[0].Line != 7 {
		t.Errorf("diagnostics: %+v", bad)
	}
	old := readResult([]byte(`{"success":false,"compiler_err":"/a/sketch.ino:3:10: fatal error: Nope.h: No such file or directory\n #include <Nope.h>\n"}`))
	if old.Missing != "Nope.h" || len(old.Problems) != 1 || old.Problems[0].Line != 3 {
		t.Errorf("missing library: %+v", old)
	}
	odd := readResult([]byte(`{"success":false,"compiler_err":"lib.cpp:1:1: error: broken","error":"exit status 1"}`))
	if !strings.Contains(odd.Said, "broken") {
		t.Errorf("an error in a library: %+v", odd)
	}
}

func TestDownloads(t *testing.T) {
	data := []byte("program")
	sum := sha256.Sum256(data)
	list := hex.EncodeToString(sum[:]) + "  a.zip\n" + strings.Repeat("0", 64) + "  b.zip\n"
	if !listed(list, "a.zip", data) || listed(list, "b.zip", data) || listed(list, "c.zip", data) {
		t.Error("checksums")
	}
	var z bytes.Buffer
	zw := zip.NewWriter(&z)
	f, _ := zw.Create("arduino-cli.exe")
	_, _ = f.Write(data)
	zw.Close()
	if got, err := unpack("x.zip", "arduino-cli.exe", z.Bytes()); err != nil || !bytes.Equal(got, data) {
		t.Error("zip", err)
	}
	var g bytes.Buffer
	gw := gzip.NewWriter(&g)
	tw := tar.NewWriter(gw)
	_ = tw.WriteHeader(&tar.Header{Name: "arduino-cli", Typeflag: tar.TypeReg, Size: int64(len(data)), Mode: 0o755})
	_, _ = tw.Write(data)
	tw.Close()
	gw.Close()
	if got, err := unpack("x.tar.gz", "arduino-cli", g.Bytes()); err != nil || !bytes.Equal(got, data) {
		t.Error("tar.gz", err)
	}
}

func TestNames(t *testing.T) {
	for name, want := range map[string]bool{"Adafruit SSD1306": true, "DHT sensor library": true, "107-Arduino-Servo": true, "--config-file": false, "": false, "a;b": false} {
		if libName.MatchString(name) != want {
			t.Errorf("%q", name)
		}
	}
}

func TestWordsFor(t *testing.T) {
	for q, want := range map[string]string{
		"display":             "display",
		"TM1637Display.h":     "TM1637",
		"LiquidCrystal_I2C.h": "provides=LiquidCrystal_I2C.h|LiquidCrystal I2C|Liquid",
		"DHT.h":               "DHT sensor library",
		"IRremote.hpp":        "provides=IRremote.hpp|IRremote",
		"TinyGPS++.h":         "TinyGPSPlus",
	} {
		if got := strings.Join(wordsFor(q), "|"); got != want {
			t.Errorf("%s: %s, want %s", q, got, want)
		}
	}
}

func TestKeyStays(t *testing.T) {
	dir := t.TempDir()
	a, err := loadKey(dir)
	if err != nil || len(a) != 32 {
		t.Fatal(a, err)
	}
	if b, _ := loadKey(dir); a != b {
		t.Error("the key changed")
	}
}

// With the real Arduino CLI: WIREITUP_REAL=1 go test. It downloads the tool and the compiler into a new folder.
func TestReal(t *testing.T) {
	if os.Getenv("WIREITUP_REAL") == "" {
		t.Skip("set WIREITUP_REAL=1 to try the real Arduino CLI")
	}
	dir := t.TempDir()
	if keep := os.Getenv("WIREITUP_DIR"); keep != "" {
		dir = keep
	}
	a := &arduino{dir: dir, say: func(s string) { t.Log(s) }}
	a.setUp()
	if ready, doing := a.state(); !ready {
		t.Fatal(doing)
	}
	c := a.compile("void setup() { pinMode(13, OUTPUT); }\nvoid loop() {}\n", "uno")
	if !c.OK || !strings.HasPrefix(c.Hex, ":") || c.Flash == 0 {
		t.Fatalf("a simple sketch: %+v", c)
	}
	for _, b := range []string{"mega", "mini"} { // a Mega has pin 53 and three more serial ports, a Pro Mini has A7
		code := map[string]string{"mega": "void setup() { Serial3.begin(9600); digitalWrite(53, HIGH); }\nvoid loop() {}\n", "mini": "void setup() { Serial.println(analogRead(A7)); }\nvoid loop() {}\n"}[b]
		if c = a.compile(code, b); !c.OK || c.Flash == 0 {
			t.Errorf("a sketch for the %s: %+v", b, c)
		}
	}
	if c = a.compile("void setup() { Serial3.begin(9600); }\nvoid loop() {}\n", "uno"); c.OK {
		t.Error("an Uno has no Serial3, but this compiled")
	}
	if c = a.compile("void setup() {\n  foo();\n}\nvoid loop() {}\n", "nano"); c.OK || len(c.Problems) == 0 || c.Problems[0].Line != 2 {
		t.Errorf("a mistake on line 2: %+v", c)
	}
	sketch := "#include <TM1637Display.h>\nTM1637Display d(2, 3);\nvoid setup() { d.setBrightness(5); d.showNumberDec(42); }\nvoid loop() {}\n"
	a.change("uninstall", "TM1637")
	if c = a.compile(sketch, "uno"); c.Missing != "TM1637Display.h" {
		t.Errorf("a library that isn't there: %+v", c)
	}
	found := a.search("TM1637Display.h")
	names, _ := json.Marshal(found)
	if !strings.Contains(string(names), `"TM1637"`) {
		t.Fatalf("search by header: %s", names)
	}
	if r := a.change("install", "TM1637"); r["ok"] != true {
		t.Fatalf("install: %v", r)
	}
	if c = a.compile(sketch, "uno"); !c.OK {
		t.Errorf("with the library: %+v", c)
	}
	for h, want := range map[string]string{
		"LiquidCrystal_I2C.h": "LiquidCrystal I2C", "HX711.h": "HX711", "MFRC522.h": "MFRC522", "LedControl.h": "LedControl", "RTClib.h": "RTClib", "DHT.h": "DHT sensor library", "IRremote.hpp": "IRremote",
		"TinyGPS++.h": "TinyGPSPlus", "U8g2lib.h": "U8g2", "FastLED.h": "FastLED", "Keypad.h": "Keypad", "Encoder.h": "Encoder", "BH1750.h": "BH1750", "VL53L0X.h": "VL53L0X", "RF24.h": "RF24",
		"Adafruit_SSD1306.h": "Adafruit SSD1306", "AccelStepper.h": "AccelStepper", "Adafruit_NeoPixel.h": "Adafruit NeoPixel", "OneWire.h": "OneWire", "DallasTemperature.h": "DallasTemperature",
		"Servo.h": "Servo", "Adafruit_BMP280.h": "Adafruit BMP280 Library", "Adafruit_Sensor.h": "Adafruit Unified Sensor", "Adafruit_GFX.h": "Adafruit GFX Library",
	} {
		l := a.search(h)
		top := []string{}
		for i := 0; i < len(l.List) && i < 4; i++ {
			top = append(top, l.List[i].Name)
		}
		t.Logf("%s: %d found, first %q", h, len(l.List), top)
		if len(top) == 0 || top[0] != want {
			t.Errorf("%s should give %s first", h, want)
		}
	}
	if l := a.installed(); len(l.List) == 0 || l.Error != "" {
		t.Errorf("installed: %+v", l)
	}
	if out := os.Getenv("WIREITUP_HEX"); out != "" {
		_ = os.WriteFile(out, []byte(c.Hex), 0o644)
	}
}
