"""Read the synthetic document from stdin. No access to a user file is required."""
import json
import sys

import pymupdf

with pymupdf.open(stream=sys.stdin.buffer.read(), filetype="pdf") as document:
    pages = [{"page": page.number + 1, "text": page.get_text().strip()} for page in document]
    print(json.dumps({"source": sys.argv[1], "version": sys.argv[2], "pages": pages}))
