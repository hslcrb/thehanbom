"""School-local x east and z south in metres. Shared with the playable court."""
import json
from pathlib import Path
from types import SimpleNamespace

layout = SimpleNamespace(**json.loads(
    (Path(__file__).resolve().parents[1] / 'court-layout.json').read_text()
))
