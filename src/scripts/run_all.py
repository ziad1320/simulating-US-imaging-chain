"""Run the whole chain. python src/scripts/run_all.py [--quick | --medium] [--noise]
--medium (21 angles, half density, ~15 min) is the run behind the report; --quick (~4 min) is a fast check."""
import subprocess, sys
from pathlib import Path

here = Path(__file__).resolve().parent
flags = [a for a in sys.argv[1:] if a in ("--quick", "--medium", "--noise")]
for cmd in (["01_probe_pulse.py"], ["02_phantoms.py"], ["03_simulate.py"] + flags, ["04_das.py"], ["05_nsi.py"], ["06_validate.py"]):
    print(f"\n######## {' '.join(cmd)}", flush=True)
    subprocess.run([sys.executable, str(here / cmd[0])] + cmd[1:], check=True)
