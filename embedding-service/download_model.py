"""Downloads intfloat/multilingual-e5-small into the Hugging Face cache (about 470 MB, one time).

After this, the service starts without internet. Set HF_HUB_OFFLINE=1 to guarantee it never re-downloads.
"""

import os

from sentence_transformers import SentenceTransformer

name = os.getenv("EMBEDDING_MODEL", "intfloat/multilingual-e5-small")
model = SentenceTransformer(name, device="cpu")
vector = model.encode(["query: tes"], normalize_embeddings=True)
print(f"OK: {name} loaded, output dimensions = {vector.shape[1]}")
