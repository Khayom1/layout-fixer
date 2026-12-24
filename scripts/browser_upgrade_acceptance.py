#!/usr/bin/env python3
"""Compatibility entry point for the exact main 4.3 native upgrade acceptance."""
import argparse
from pathlib import Path
from native_file_acceptance import run

if __name__ == "__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--previous-root",type=Path,required=True)
    args=parser.parse_args()
    run(args.previous_root.resolve(),legacy=True,upgrade_only=True)
