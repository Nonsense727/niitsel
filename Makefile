# Every command of the project. `make` alone lists them. Written for GNU Make 3.81 (macOS default).
SHELL := /bin/bash
.DEFAULT_GOAL := help

API := apps/api
WEB := apps/web
UV  := uv run --directory $(API) --frozen
WEBX := cd $(WEB) && pnpm

# PostgreSQL 18 runs natively from a data directory inside the repository, on its own port.
# macOS refuses to start it without a valid LC_ALL.
PGPORT ?= 5433
PGBIN  ?= $(firstword $(wildcard /opt/homebrew/opt/postgresql@18/bin /usr/local/opt/postgresql@18/bin /usr/lib/postgresql/18/bin))
PGDATA := $(CURDIR)/.local/pg18
PGOPTS := -p $(PGPORT) -c listen_addresses=127.0.0.1 -c unix_socket_directories=''
PSQL   := $(PGBIN)/psql -h 127.0.0.1 -p $(PGPORT) -U niitsel

GENERATED := $(API)/openapi.json $(WEB)/src/lib/api/gen $(WEB)/src/content/questionnaire.gen.json

.PHONY: help doctor setup up down migrate seed db-reset migrate-prod archive-plan archive gen gen-check dev dev-api dev-web \
        fmt lint typecheck test test-api test-web build check e2e clean

help: ## list the commands
	@grep -hE '^[a-z-]+:.*## ' $(MAKEFILE_LIST) | awk 'BEGIN{FS=":.*## "}{printf "  \033[1m%-14s\033[0m %s\n",$$1,$$2}'

doctor: ## check that this machine has what the project needs (installs nothing)
	@ok=1; \
	command -v uv   >/dev/null || { echo "missing uv            -> brew install uv"; ok=0; }; \
	command -v node >/dev/null || { echo "missing Node.js 26    -> brew install node"; ok=0; }; \
	command -v node >/dev/null && { [ "$$(node -p 'process.versions.node.split(`.`)[0]')" = 26 ] || { echo "Node.js 26 is required, found $$(node -v)"; ok=0; }; }; \
	command -v pnpm >/dev/null || { echo "missing pnpm          -> npm install -g pnpm (any 10.x or newer; the project selects its own version)"; ok=0; }; \
	[ -n "$(PGBIN)" ] || { echo "missing PostgreSQL 18 -> brew install postgresql@18   (without it: see compose.yaml)"; ok=0; }; \
	[ $$ok = 1 ] && echo "doctor: everything is here" || exit 1

setup: doctor ## prepare a fresh clone: dependencies, database, demo data, git hooks
	uv sync --directory $(API) --locked
	$(WEBX) install --frozen-lockfile
	uv run --project $(API) --frozen prek install
	$(MAKE) up migrate seed

up: ## start PostgreSQL 18 on port 5433
	@test -d "$(PGDATA)" || "$(PGBIN)/initdb" -D "$(PGDATA)" -U niitsel --auth=trust -E UTF8 --locale=C --locale-provider=builtin --builtin-locale=C.UTF-8 >/dev/null
	@"$(PGBIN)/pg_ctl" -D "$(PGDATA)" status >/dev/null || LC_ALL=C "$(PGBIN)/pg_ctl" -D "$(PGDATA)" -w -l "$(PGDATA)/server.log" -o "$(PGOPTS)" start >/dev/null
	@$(PSQL) -d postgres -tAc "select 1 from pg_database where datname='niitsel'" | grep -q 1 || "$(PGBIN)/createdb" -h 127.0.0.1 -p $(PGPORT) -U niitsel niitsel
	@echo "PostgreSQL is ready on 127.0.0.1:$(PGPORT)"

down: ## stop PostgreSQL
	"$(PGBIN)/pg_ctl" -D "$(PGDATA)" -m fast stop

migrate: ## apply migrations to the local database
	$(UV) alembic upgrade head

seed: ## load the fictional demo data (safe to repeat)
	$(UV) niitsel seed

db-reset: ## drop and rebuild the local database
	$(PSQL) -d postgres -c 'drop database if exists niitsel with (force)' -c 'create database niitsel'
	$(MAKE) migrate seed

migrate-prod: ## apply migrations to Neon; needs DATABASE_URL_UNPOOLED in the environment
	@test -n "$$DATABASE_URL_UNPOOLED" || { echo "set DATABASE_URL_UNPOOLED (the direct Neon string) first"; exit 1; }
	DATABASE_URL="$$DATABASE_URL_UNPOOLED" $(UV) alembic upgrade head

archive-plan: ## print what the evidence archiver would ask for, and send nothing
	@$(UV) niitsel archive --dry-run

archive: ## keep dated copies of the public documents listed in ~/niitsel-archive/sources.yaml
	@$(UV) niitsel archive

gen: ## regenerate the API contract, the web client and the static questionnaire
	$(UV) niitsel export-openapi
	$(UV) niitsel export-questionnaire
	$(WEBX) api:gen

gen-check: gen ## fail when generated files were not committed
	@git diff --exit-code --stat -- $(GENERATED) || { echo "generated files changed: commit the result of 'make gen'"; exit 1; }

dev: ## API on :8000 and web on :3000
	@$(MAKE) -j2 dev-api dev-web

dev-api:
	API_DOCS=1 $(UV) uvicorn niitsel.main:app --reload --port 8000 --no-access-log

dev-web:
	$(WEBX) dev

fmt: ## format and apply safe lint fixes
	$(UV) ruff check --fix .
	$(UV) ruff format .
	$(WEBX) fix

lint: ## lint both apps and check the import boundaries
	$(UV) ruff check .
	$(UV) ruff format --check .
	$(UV) lint-imports
	$(WEBX) lint

typecheck: ## type-check both apps
	$(UV) ty check
	$(WEBX) typecheck

test: test-api test-web ## unit, integration and policy tests

test-api:
	$(UV) pytest -q

test-web:
	$(WEBX) test

build: ## production build of the web app
	$(WEBX) build

check: ## what CI runs, except the browser tests
	@$(MAKE) gen-check
	@$(MAKE) -j4 lint typecheck test-api test-web

e2e: ## browser tests against a production build (needs `make up migrate seed`)
	cd $(WEB) && API_ORIGIN=http://127.0.0.1:8100 pnpm build && pnpm e2e

clean: ## remove build output (keeps the database)
	rm -rf $(WEB)/.next $(WEB)/playwright-report $(WEB)/test-results $(API)/.pytest_cache $(API)/.ruff_cache $(API)/.hypothesis
