"""Assemble custom_components/garland/frontend/garland-card.js (no bundler needed)."""
from pathlib import Path

here = Path(__file__).parent
out = here.parent / "custom_components" / "garland" / "frontend" / "garland-card.js"
parts = [(here / "garland-card.head.js").read_text(), (here / "style.js").read_text(), (here / "garland-card.class.js").read_text()]
out.write_text("\n".join(parts))
print("wrote", out, out.stat().st_size, "bytes")
