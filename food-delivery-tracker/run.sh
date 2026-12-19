#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "${SCRIPT_DIR}"

SKIP_TESTS=false
SKIP_RUN=false
APP_ARGS=()

for arg in "$@"; do
  case "${arg}" in
    --skip-tests) SKIP_TESTS=true ;;
    --skip-run)   SKIP_RUN=true ;;
    --help|-h)
      echo "Usage: ./run.sh [--skip-tests] [--skip-run] [--count=N] [--query=TEXT] [--status=STATUS] [--zone=ZONE] [--config=PATH]"
      exit 0
      ;;
    *)
      APP_ARGS+=("${arg}")
      ;;
  esac
done

echo "[1/4] Verifying project tooling..."
if [[ ! -f "pom.xml" ]]; then
  echo "ERROR: pom.xml not found in ${SCRIPT_DIR}" >&2
  exit 1
fi

command -v java >/dev/null 2>&1 || { echo "ERROR: java not found on PATH. Install JDK 21+." >&2; exit 1; }
command -v mvn >/dev/null 2>&1 || { echo "ERROR: mvn not found on PATH. Install Maven 3.9+." >&2; exit 1; }

JAVA_VERSION_LINE="$(java -version 2>&1 | head -n 1)"
echo "Using: ${JAVA_VERSION_LINE}"
echo "Using: $(mvn -version | head -n 1)"

if [[ "${SKIP_TESTS}" == "true" ]]; then
  echo "[2/4] Building project (skipping tests as requested)..."
  mvn -B -q clean package -DskipTests
  echo "[3/4] Tests skipped."
else
  echo "[2/4] Compiling & packaging project..."
  mvn -B clean test package
  echo "[3/4] All JUnit 5 tests passed."
fi

if [[ "${SKIP_RUN}" == "true" ]]; then
  echo "[4/4] Run skipped (--skip-run)."
  exit 0
fi

JAR_PATH="target/food-delivery-tracker-1.0.0.jar"
echo "[4/4] Running Main entry point..."
if [[ ${#APP_ARGS[@]} -gt 0 ]]; then
  java -jar "${JAR_PATH}" "${APP_ARGS[@]}"
else
  java -jar "${JAR_PATH}"
fi
