# WireItUp

**Wire it up. Code it. Watch it work.**

WireItUp is a free, open source way to learn electronics on your own. Build circuits, write Arduino code, break things safely and see what happens, without buying any hardware.

**No paywalls. No ads. No account needed.** Everything runs in your browser.

## Try it

Open `index.html` in a browser. There is nothing to install or build. The 3D view needs an internet connection the first time, because it loads Three.js.

## What you can do

- **Build.** 48 parts and modules, with wires that find their own neat path. Drag parts smoothly with their wires attached, draw a box to select several, and copy, paste or duplicate them. Slide any wire by hand to line it up, or leave its end loose on the mat and carry on later.
- **Try any module in one click.** *Show an example* wires a sensor, display or motor to the Uno and loads a working sketch for it.
- **Code.** Write Arduino sketches and run them on a simulated Uno, with a serial monitor and plotter. Mistakes are explained in plain words.
- **Measure.** Multimeter, oscilloscope, and moving dots that show the current.
- **Understand.** Warnings for shorts, backwards parts, missing resistors, overloaded pins and unpowered modules.
- **Learn.** 17 step-by-step projects that check your wiring, 9 find-the-fault challenges, and calculators.
- **Schematic.** Drawn from your wiring automatically.
- **PCB.** Automatic placement and routing for a 2-layer factory board or a 1-layer home-etched board. An Uno circuit becomes a shield. Saves Gerber files and a printable etching sheet.
- **3D.** Watch your circuit being assembled piece by piece, running live. Every part is modelled in Blender, and the free camera lets you fly anywhere and go right up to a part.

## Parts

| | |
|---|---|
| Boards | Uno, breadboard |
| Basics | LED, resistor, capacitor, diode, NPN transistor |
| Controls | Button, slide switch, potentiometer, joystick, 4x4 keypad, touch sensor, tilt switch |
| Sensors | Light, TMP36 temperature, DHT11 humidity, HC-SR04 distance, PIR motion, soil moisture, water level, MQ-2 gas, flame, sound, infrared obstacle, pressure |
| Displays | RGB LED, 7-segment digit, 4-digit TM1637, 16x2 LCD (I2C), SSD1306 OLED, 8x8 LED matrix (MAX7219), traffic light, NeoPixel strip |
| Motors and sound | Servo, DC motor, stepper with driver, L298N motor driver, relay, buzzer |
| Power | Battery, transformer, 7805 regulator, load resistor |
| Chips | Logic gates (7400, 7402, 7404, 7408, 7432, 7486), 555 timer, 74HC595 shift register, DS3231 clock |

## Good to know

- **Sketches run in a simulator written for this project.** It covers the C++ that beginner sketches use, with the Uno's number sizes, plus Serial and these libraries: Servo, Stepper, LiquidCrystal_I2C, Adafruit_SSD1306, TM1637Display, LedControl, Adafruit_NeoPixel, Keypad, DHT and RTClib. Classes, other libraries and direct register access are not supported yet.
- **Values are estimates** from simplified part models. Always check a real circuit before you power it.
- **Check a PCB before you order or etch it.** Open the Gerber files in a viewer and compare the footprints with your real parts.
- **Never build or open the 220 V side of a power supply without a qualified person.** To try the AC project for real, start from a ready-made low-voltage AC adapter.

## How the code is organised

Plain JavaScript, with no build step. The part pictures and 3D models are already made, so you only need Blender to change how a part looks.

| File | What it does |
|---|---|
| `js/parts.js` | Every part: pins, values and sliders |
| `js/modules.js` | Plug-in modules. Each entry holds everything about one module: pins, electrical behaviour, markings, 3D motion and its example |
| `js/looks.js` | How parts look: their picture, plus markings and live details drawn on top |
| `models/` | Python scripts that model every part in Blender |
| `img/`, `js/pictures.js`, `js/models.js` | Pictures and 3D meshes made by `models/build.py`. Don't edit these by hand |
| `js/core.js` | Connections and the wire router |
| `js/engine.js` | The circuit simulator |
| `js/arduino.js` | Reads and runs Arduino sketches |
| `js/libs.js` | Arduino libraries for the modules |
| `js/learn.js` | Projects and challenges, written as data |
| `js/schematic.js`, `js/pcb.js`, `js/view3d.js` | The other views |
| `js/tools.js` | Calculators |
| `js/edit.js` | Selecting, dragging, wiring, moving the view, and all the motion |
| `js/app.js` | Running, checking, panels, saving |

**To add a module:** add one entry to `js/modules.js` and one model to `models/parts_mods.py`. The top of `modules.js` explains each field. If it needs an Arduino library, add that to `libs.js`.

**To add a basic part:** add it to `DEF` in `parts.js`, give it a look in `looks.js`, a Blender model in `models/`, its behaviour in `engine.js`, a symbol in `schematic.js` and an entry in `view3d.js`. **To add a project:** add its parts, wires and code to `PROJECTS` in `learn.js`. The written steps and the wiring checks are made for you.

### Changing the 3D models

You don't need the Blender app. The scripts use Blender's Python package, which needs Python 3.13:

```
python3.13 -m venv env
env/bin/pip install bpy pillow
env/bin/python models/build.py led     # build one part
env/bin/python models/build.py         # build everything, about 20 minutes
```

## Roadmap

- [ ] Real compiled sketches, using [avr8js](https://github.com/wokwi/avr8js) and a small helper app on the learner's own computer
- [ ] Upload to a real Uno
- [ ] Move the circuit engine and routers to Rust (WebAssembly)
- [ ] ESP32, Nano and Mega
- [ ] More modules: RFID reader, infrared remote, Bluetooth, MPU-6050, rotary encoder
- [ ] Filipino and other languages

## Contributing

Everyone is welcome. Bug reports, project ideas and new parts all help. Please open an issue before starting a large change.

## License

GNU Affero General Public License v3.0. You can use, study, change and share WireItUp. If you distribute a modified version or run one as an online service, you must share its source code too.

The 3D view uses [Three.js](https://threejs.org) (MIT license). The letters on the LCD and OLED come from [oled-font-5x7](https://www.npmjs.com/package/oled-font-5x7) (MIT license). The text is set in IBM Plex Sans (SIL Open Font License). The part models were made for this project. WireItUp is an independent project and is not affiliated with Arduino.
