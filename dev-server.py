#!/usr/bin/env python3
"""Kept for habit: the local site needs /api/rpc, so this just starts the Node dev server (same as `npm run dev [port]`)."""
import os, sys
os.execvp("node", ["node", os.path.join(os.path.dirname(os.path.abspath(__file__)), "dev-server.js"), *sys.argv[1:]])
