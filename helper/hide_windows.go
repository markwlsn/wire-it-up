package main

import (
	"os/exec"
	"syscall"
)

// hide keeps the Arduino CLI from opening a window of its own.
func hide(cmd *exec.Cmd) { cmd.SysProcAttr = &syscall.SysProcAttr{HideWindow: true} }
