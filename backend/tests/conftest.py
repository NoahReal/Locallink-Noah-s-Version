import os
import tempfile

# isolated database for the test run (must be set before the app is imported)
_tmp = tempfile.mkdtemp()
os.environ["DB_PATH"] = os.path.join(_tmp, "test.db")
os.environ["AI_SUMMARY"] = "off"
