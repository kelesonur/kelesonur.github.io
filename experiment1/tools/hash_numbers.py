"""Hash student numbers for the Experiment 1 block list (PBKDF2-SHA256, same settings as experiment.js).
Usage: python3 hash_numbers.py numbers.txt   (one 10-digit number per line). Prints a JS array."""
import hashlib, sys
SALT, ITER = b"tobi-deney1-2026", 100000
nums = sorted({l.strip() for l in open(sys.argv[1]) if l.strip()})
hs = [hashlib.pbkdf2_hmac("sha256", n.encode(), SALT, ITER).hex() for n in nums]
print("[\n" + ",\n".join(f'  "{h}"' for h in sorted(hs)) + "]")
