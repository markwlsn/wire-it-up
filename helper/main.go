// WireItUp helper: compiles Arduino sketches on your own computer, for the WireItUp web page.
//
// The page can't run a compiler, so this small program does it with the official Arduino CLI. It only listens to this
// computer (127.0.0.1), and only answers pages that know the key it made the first time it ran.
package main

import (
	"crypto/rand"
	"crypto/subtle"
	"encoding/hex"
	"encoding/json"
	"flag"
	"fmt"
	"io"
	"net"
	"net/http"
	"net/url"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"runtime"
	"strings"
)

const (
	version = "1.0.0"
	port    = "8437"
	home    = "https://wire-it-up.wrio-byte.workers.dev"
)

func main() {
	site := flag.String("site", home, "address of the WireItUp page that may use this helper")
	quiet := flag.Bool("quiet", false, "don't open the page")
	flag.Parse()

	dir, err := os.UserConfigDir()
	if err != nil {
		stop("I can't find a folder for my settings: " + err.Error())
	}
	dir = filepath.Join(dir, "WireItUp helper")
	key, err := loadKey(dir)
	if err != nil {
		stop("I can't save my settings: " + err.Error())
	}
	page := strings.TrimRight(*site, "/") + "/#/helper/" + key

	fmt.Println("WireItUp helper " + version)
	fmt.Println("Keep this window open while you use the real compiler. Close it to stop.")
	fmt.Println()

	listener, err := net.Listen("tcp", "127.0.0.1:"+port)
	if err != nil {
		if !*quiet {
			openPage(page)
		}
		stop("Another helper is already running, so this one isn't needed.")
	}
	tools := &arduino{dir: dir, say: func(s string) { fmt.Println(s) }}
	go tools.setUp()
	fmt.Println("Connected page: " + page)
	if !*quiet {
		openPage(page)
	}
	if err := http.Serve(listener, newServer(tools, key, *site)); err != nil {
		stop(err.Error())
	}
}

func stop(why string) {
	fmt.Println(why)
	fmt.Println("Press Enter to close.")
	fmt.Scanln()
	os.Exit(1)
}

// The key stays the same, so the page only has to be connected once.
func loadKey(dir string) (string, error) {
	file := filepath.Join(dir, "key")
	if b, err := os.ReadFile(file); err == nil && len(strings.TrimSpace(string(b))) == 32 {
		return strings.TrimSpace(string(b)), nil
	}
	b := make([]byte, 16)
	if _, err := rand.Read(b); err != nil {
		return "", err
	}
	if err := os.MkdirAll(dir, 0o700); err != nil {
		return "", err
	}
	key := hex.EncodeToString(b)
	return key, os.WriteFile(file, []byte(key), 0o600)
}

func openPage(address string) {
	switch runtime.GOOS {
	case "windows":
		_ = exec.Command("rundll32", "url.dll,FileProtocolHandler", address).Start()
	case "darwin":
		_ = exec.Command("open", address).Start()
	default:
		_ = exec.Command("xdg-open", address).Start()
	}
}

// ---------- The server ----------

type server struct {
	tools *arduino
	key   string
	site  string
}

func newServer(tools *arduino, key, site string) http.Handler {
	u, _ := url.Parse(site)
	s := &server{tools: tools, key: key}
	if u != nil {
		s.site = u.Scheme + "://" + u.Host
	}
	return s
}

// A copy of WireItUp on this computer may use the helper too, also one opened as a file (its origin is "null").
var local = regexp.MustCompile(`^(null|https?://(localhost|127\.0\.0\.1)(:\d+)?)$`)

func (s *server) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	// Another site could point its own name at 127.0.0.1, so the name has to be right
	if host, _, _ := net.SplitHostPort(r.Host); host != "127.0.0.1" && host != "localhost" {
		http.Error(w, "wrong host", http.StatusForbidden)
		return
	}
	origin := r.Header.Get("Origin")
	if origin != s.site && !local.MatchString(origin) {
		http.Error(w, "this page may not use the helper", http.StatusForbidden)
		return
	}
	h := w.Header()
	h.Set("Access-Control-Allow-Origin", origin)
	h.Set("Vary", "Origin")
	if r.Method == http.MethodOptions {
		h.Set("Access-Control-Allow-Methods", "GET, POST")
		h.Set("Access-Control-Allow-Headers", "Content-Type, X-Key")
		h.Set("Access-Control-Allow-Private-Network", "true")
		h.Set("Access-Control-Max-Age", "600")
		w.WriteHeader(http.StatusNoContent)
		return
	}
	if subtle.ConstantTimeCompare([]byte(r.Header.Get("X-Key")), []byte(s.key)) != 1 {
		http.Error(w, "wrong key", http.StatusUnauthorized)
		return
	}
	var in struct{ Code, Board, Name string }
	if r.Method == http.MethodPost {
		if err := json.NewDecoder(io.LimitReader(r.Body, 1<<20)).Decode(&in); err != nil {
			http.Error(w, "bad request", http.StatusBadRequest)
			return
		}
	}
	var out any
	switch r.Method + " " + r.URL.Path {
	case "GET /hello":
		ready, doing := s.tools.state()
		out = map[string]any{"app": "wireitup-helper", "version": version, "ready": ready, "doing": doing}
	case "POST /compile":
		out = s.tools.compile(in.Code, in.Board)
	case "GET /libraries":
		out = s.tools.installed()
	case "GET /search":
		out = s.tools.search(r.URL.Query().Get("q"))
	case "POST /install":
		out = s.tools.change("install", in.Name)
	case "POST /remove":
		out = s.tools.change("uninstall", in.Name)
	default:
		http.NotFound(w, r)
		return
	}
	h.Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(out)
}
