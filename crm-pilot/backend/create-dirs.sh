#!/usr/bin/env bash
# File 5: Create all necessary empty directories for the Spring Boot project.
# Run from backend directory: bash create-dirs.sh

set -e
BASE=src/main/java/com/mycompany/appliance/sales
mkdir -p "$BASE/entity" "$BASE/mapper" "$BASE/dto" "$BASE/service" "$BASE/controller" "$BASE/config" "$BASE/handler"
mkdir -p src/main/resources/mapper
mkdir -p src/test/java/com/mycompany/appliance/sales
