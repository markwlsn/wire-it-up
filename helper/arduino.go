package main

import (
	"archive/tar"
	"archive/zip"
	"bytes"
	"compress/gzip"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"runtime"
	"sort"
	"strconv"
	"strings"
	"sync"
	"time"
)

// The official Arduino command line tool. It is downloaded the first time, unless it is already installed.
const (
	cliVersion = "1.6.1"
	cliSite    = "https://downloads.arduino.cc/arduino-cli/"
	core       = "arduino:avr"
)

type arduino struct {
	dir   string
	say   func(string)
	busy  sync.Mutex // one job at a time
	mu    sync.Mutex
	cli   string
	ready bool
	doing string
}

func (a *arduino) state() (bool, string) {
	a.mu.Lock()
	defer a.mu.Unlock()
	return a.ready, a.doing
}

func (a *arduino) tell(ready bool, doing string) {
	a.mu.Lock()
	news := a.doing != doing
	a.ready, a.doing = ready, doing
	a.mu.Unlock()
	if news && doing != "" {
		a.say(doing)
	}
}

// setUp gets everything ready: the Arduino CLI, and the compiler for the Uno and the Nano.
func (a *arduino) setUp() {
	a.busy.Lock()
	defer a.busy.Unlock()
	if err := a.prepare(); err != nil {
		a.tell(false, "Setting up didn't work: "+err.Error()+" Check the internet connection, then close this window and open the helper again.")
		return
	}
	a.tell(true, "")
	a.say("Ready.")
}

func (a *arduino) prepare() error {
	path, err := a.findCLI()
	if err != nil {
		return err
	}
	a.mu.Lock()
	a.cli = path
	a.mu.Unlock()
	var have struct {
		Platforms []struct {
			ID string `json:"id"`
		} `json:"platforms"`
	}
	if err := a.ask(&have, "core", "list"); err != nil {
		return err
	}
	for _, p := range have.Platforms {
		if p.ID == core {
			return nil
		}
	}
	a.tell(false, "Downloading the compiler for the Uno, about 50 MB. This happens once.")
	if _, err := a.run("core", "update-index"); err != nil {
		return err
	}
	_, err = a.run("core", "install", core)
	return err
}

func (a *arduino) findCLI() (string, error) {
	name := "arduino-cli"
	if runtime.GOOS == "windows" {
		name += ".exe"
	}
	mine := filepath.Join(a.dir, name)
	if _, err := os.Stat(mine); err == nil {
		return mine, nil
	}
	if path, err := exec.LookPath(name); err == nil {
		return path, nil
	}
	a.tell(false, "Downloading the Arduino command line tool, about 15 MB. This happens once.")
	system, ok := map[string]string{"windows/amd64": "Windows_64bit.zip", "windows/arm64": "Windows_64bit.zip", "windows/386": "Windows_32bit.zip", "darwin/amd64": "macOS_64bit.tar.gz", "darwin/arm64": "macOS_ARM64.tar.gz", "linux/amd64": "Linux_64bit.tar.gz", "linux/arm64": "Linux_ARM64.tar.gz", "linux/arm": "Linux_ARMv7.tar.gz"}[runtime.GOOS+"/"+runtime.GOARCH]
	if !ok {
		return "", errors.New("there is no Arduino CLI for this kind of computer.")
	}
	file := "arduino-cli_" + cliVersion + "_" + system
	sums, err := download(cliSite + cliVersion + "-checksums.txt")
	if err != nil {
		return "", err
	}
	pack, err := download(cliSite + file)
	if err != nil {
		return "", err
	}
	if !listed(string(sums), file, pack) {
		return "", errors.New("the download is damaged.")
	}
	program, err := unpack(file, name, pack)
	if err != nil {
		return "", err
	}
	if err := os.WriteFile(mine+".new", program, 0o755); err != nil {
		return "", err
	}
	return mine, os.Rename(mine+".new", mine)
}

func download(address string) ([]byte, error) {
	client := &http.Client{Timeout: 10 * time.Minute}
	r, err := client.Get(address)
	if err != nil {
		return nil, err
	}
	defer r.Body.Close()
	if r.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("%s answered %s.", address, r.Status)
	}
	return io.ReadAll(io.LimitReader(r.Body, 200<<20))
}

// listed tells whether a file has the checksum that Arduino published for it.
func listed(sums, file string, data []byte) bool {
	sum := sha256.Sum256(data)
	want := hex.EncodeToString(sum[:])
	for _, line := range strings.Split(sums, "\n") {
		if f := strings.Fields(line); len(f) == 2 && strings.TrimPrefix(f[1], "*") == file {
			return strings.EqualFold(f[0], want)
		}
	}
	return false
}

// unpack takes one program out of a .zip or .tar.gz file.
func unpack(file, name string, data []byte) ([]byte, error) {
	if strings.HasSuffix(file, ".zip") {
		z, err := zip.NewReader(bytes.NewReader(data), int64(len(data)))
		if err != nil {
			return nil, err
		}
		for _, f := range z.File {
			if filepath.Base(f.Name) == name {
				r, err := f.Open()
				if err != nil {
					return nil, err
				}
				defer r.Close()
				return io.ReadAll(r)
			}
		}
		return nil, errors.New("the download doesn't have the program in it.")
	}
	g, err := gzip.NewReader(bytes.NewReader(data))
	if err != nil {
		return nil, err
	}
	t := tar.NewReader(g)
	for {
		h, err := t.Next()
		if err != nil {
			return nil, errors.New("the download doesn't have the program in it.")
		}
		if h.Typeflag == tar.TypeReg && filepath.Base(h.Name) == name {
			return io.ReadAll(t)
		}
	}
}

// ---------- Running the Arduino CLI ----------

func (a *arduino) run(args ...string) ([]byte, error) {
	a.mu.Lock()
	cli := a.cli
	a.mu.Unlock()
	cmd := exec.Command(cli, append(args, "--json")...)
	var out, bad bytes.Buffer
	cmd.Stdout, cmd.Stderr = &out, &bad
	hide(cmd)
	err := cmd.Run()
	if err != nil {
		var said struct {
			Error string `json:"error"`
		}
		if json.Unmarshal(out.Bytes(), &said) == nil && said.Error != "" {
			err = errors.New(said.Error)
		} else if s := strings.TrimSpace(bad.String()); s != "" {
			err = errors.New(s)
		}
	}
	return out.Bytes(), err
}

func (a *arduino) ask(into any, args ...string) error {
	b, err := a.run(args...)
	if err != nil {
		return err
	}
	return json.Unmarshal(b, into)
}

type problem struct {
	Line int    `json:"line"`
	Text string `json:"text"`
}

type compiled struct {
	OK       bool      `json:"ok"`
	Hex      string    `json:"hex,omitempty"`
	Flash    int       `json:"flash,omitempty"`
	RAM      int       `json:"ram,omitempty"`
	Problems []problem `json:"problems,omitempty"`
	Missing  string    `json:"missing,omitempty"` // a header that no installed library has
	Said     string    `json:"said,omitempty"`    // everything the compiler said, when no line could be found
}

// The boards that WireItUp can run compiled sketches on. They all use the same compiler.
var boards = map[string]string{"uno": "arduino:avr:uno", "nano": "arduino:avr:nano", "mini": "arduino:avr:pro", "mega": "arduino:avr:mega"}

func (a *arduino) compile(code, board string) compiled {
	if ready, doing := a.state(); !ready {
		return compiled{Said: doing}
	}
	a.busy.Lock()
	defer a.busy.Unlock()
	fqbn, ok := boards[board]
	if !ok {
		fqbn = boards["uno"]
	}
	sketch := filepath.Join(a.dir, "sketch")
	build := filepath.Join(a.dir, "build-"+strings.ReplaceAll(fqbn, ":", "-"))
	if err := os.MkdirAll(sketch, 0o700); err != nil {
		return compiled{Said: err.Error()}
	}
	if err := os.WriteFile(filepath.Join(sketch, "sketch.ino"), []byte(code), 0o600); err != nil {
		return compiled{Said: err.Error()}
	}
	program := filepath.Join(build, "sketch.ino.hex")
	_ = os.Remove(program)
	out, err := a.run("compile", "--fqbn", fqbn, "--build-path", build, "--warnings", "none", sketch)
	got := readResult(out)
	if !got.OK {
		if got.Said == "" && len(got.Problems) == 0 && err != nil {
			got.Said = err.Error()
		}
		return got
	}
	hex, err := os.ReadFile(program)
	if err != nil {
		return compiled{Said: err.Error()}
	}
	got.Hex = string(hex)
	return got
}

var (
	gccError = regexp.MustCompile(`(?m)sketch\.ino:(\d+):(?:\d+:)? (?:fatal )?error: (.*)$`)
	noHeader = regexp.MustCompile(`fatal error: ([\w./+-]+): No such file or directory`)
)

// readResult turns what "arduino-cli compile --json" says into lines of the sketch and what is wrong there.
func readResult(out []byte) compiled {
	var r struct {
		Success bool   `json:"success"`
		Err     string `json:"compiler_err"`
		Error   string `json:"error"`
		Result  struct {
			Sizes []struct {
				Name string `json:"name"`
				Size int    `json:"size"`
			} `json:"executable_sections_size"`
			Diagnostics []struct {
				Severity string `json:"severity"`
				Message  string `json:"message"`
				File     string `json:"file"`
				Line     int    `json:"line"`
			} `json:"diagnostics"`
		} `json:"builder_result"`
	}
	if err := json.Unmarshal(out, &r); err != nil {
		return compiled{Said: strings.TrimSpace(string(out))}
	}
	c := compiled{OK: r.Success}
	for _, s := range r.Result.Sizes {
		switch s.Name {
		case "text":
			c.Flash = s.Size
		case "data":
			c.RAM = s.Size
		}
	}
	if c.OK {
		return c
	}
	if m := noHeader.FindStringSubmatch(r.Err); m != nil {
		c.Missing = m[1]
	}
	for _, d := range r.Result.Diagnostics {
		if (d.Severity == "ERROR" || d.Severity == "FATAL") && filepath.Base(d.File) == "sketch.ino" {
			c.Problems = append(c.Problems, problem{d.Line, d.Message})
		}
	}
	if len(c.Problems) == 0 {
		for _, m := range gccError.FindAllStringSubmatch(r.Err, -1) {
			n, _ := strconv.Atoi(m[1])
			c.Problems = append(c.Problems, problem{n, m[2]})
		}
	}
	if len(c.Problems) == 0 {
		c.Said = strings.TrimSpace(r.Err)
		if c.Said == "" {
			c.Said = r.Error
		}
		if len(c.Said) > 4000 {
			c.Said = c.Said[:4000] + " …"
		}
	}
	return c
}

// ---------- Libraries ----------

type library struct {
	Name     string `json:"name"`
	Author   string `json:"author,omitempty"`
	Sentence string `json:"sentence,omitempty"`
	Version  string `json:"version,omitempty"`
}

type libraries struct {
	List  []library `json:"list"`
	Error string    `json:"error,omitempty"`
}

func (a *arduino) installed() libraries {
	if ready, doing := a.state(); !ready {
		return libraries{List: []library{}, Error: doing}
	}
	a.busy.Lock()
	defer a.busy.Unlock()
	var r struct {
		Libs []struct {
			Library library `json:"library"`
		} `json:"installed_libraries"`
	}
	out := libraries{List: []library{}}
	if err := a.ask(&r, "lib", "list"); err != nil {
		out.Error = err.Error()
		return out
	}
	for _, l := range r.Libs {
		out.List = append(out.List, l.Library)
	}
	return out
}

// wordsFor gives what to search for, best first. Many libraries don't say which headers they have, so for a header such as
// TM1637Display.h the name itself is tried too, and then its first word.
func wordsFor(q string) []string {
	name := strings.TrimSuffix(strings.TrimSuffix(q, ".hpp"), ".h")
	if name == q {
		return []string{q}
	}
	if n := known[q]; n != "" {
		return []string{n}
	}
	name = strings.NewReplacer("_", " ", "/", " ", "+", "").Replace(name)
	words := []string{"provides=" + q, name}
	if first := firstWord.FindString(name); len(first) > 2 && first != name {
		words = append(words, first)
	}
	return words
}

// Popular headers whose library has another name.
var known = map[string]string{
	"Adafruit_BMP280.h": "Adafruit BMP280 Library", "Adafruit_GFX.h": "Adafruit GFX Library", "Adafruit_I2CDevice.h": "Adafruit BusIO", "Adafruit_Sensor.h": "Adafruit Unified Sensor",
	"DHT.h": "DHT sensor library", "DHT_U.h": "DHT sensor library", "TinyGPS++.h": "TinyGPSPlus", "TM1637Display.h": "TM1637", "U8g2lib.h": "U8g2", "U8x8lib.h": "U8g2",
}

// rank is low for a library whose name is close to what was asked for.
func rank(name, asked string) int {
	plain := strings.NewReplacer("_", "", " ", "", "-", "")
	name, asked = strings.ToLower(plain.Replace(name)), strings.ToLower(plain.Replace(asked))
	switch {
	case name == asked:
		return 0
	case strings.HasPrefix(name, asked):
		return 1
	case strings.Contains(name, asked):
		return 2
	}
	return 3
}

var firstWord = regexp.MustCompile(`^([A-Z]+[0-9]+|[A-Z]+[a-z]+[0-9]*|[a-zA-Z0-9]+)`)

// search looks for words, or for the library that has a header when q ends in .h
func (a *arduino) search(q string) libraries {
	out := libraries{List: []library{}}
	if ready, doing := a.state(); !ready {
		out.Error = doing
		return out
	}
	q = strings.TrimSpace(q)
	if q == "" || len(q) > 80 || strings.HasPrefix(q, "-") {
		return out
	}
	a.busy.Lock()
	defer a.busy.Unlock()
	seen, asked := map[string]bool{}, q
	for i, words := range wordsFor(q) {
		if !strings.HasPrefix(words, "provides=") && i < 2 {
			asked = words
		}
		if i > 1 && len(out.List) > 0 {
			break
		}
		var r struct {
			Libs []struct {
				Name   string  `json:"name"`
				Latest library `json:"latest"`
			} `json:"libraries"`
		}
		if err := a.ask(&r, "lib", "search", words, "--omit-releases-details"); err != nil {
			out.Error = err.Error()
			return out
		}
		for _, l := range r.Libs {
			if l.Latest.Name = l.Name; !seen[l.Name] {
				seen[l.Name] = true
				out.List = append(out.List, l.Latest)
			}
		}
	}
	sort.SliceStable(out.List, func(i, j int) bool { return rank(out.List[i].Name, asked) < rank(out.List[j].Name, asked) })
	if len(out.List) > 60 {
		out.List = out.List[:60]
	}
	return out
}

var libName = regexp.MustCompile(`^[\pL\pN_][\pL\pN_ .+\-()&'!,/]{0,99}$`)

func (a *arduino) change(how, name string) map[string]any {
	if ready, doing := a.state(); !ready {
		return map[string]any{"ok": false, "error": doing}
	}
	if !libName.MatchString(name) {
		return map[string]any{"ok": false, "error": "That isn't the name of a library."}
	}
	a.busy.Lock()
	defer a.busy.Unlock()
	a.say(map[string]string{"install": "Installing ", "uninstall": "Removing "}[how] + name)
	if _, err := a.run("lib", how, name); err != nil {
		return map[string]any{"ok": false, "error": err.Error()}
	}
	return map[string]any{"ok": true}
}
