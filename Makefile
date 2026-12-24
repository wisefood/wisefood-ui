DOCKER=docker
IMAGE=wisefood/wisefood-ui
SHA:=$(shell git rev-parse --short HEAD)
IMGTAG=$(IMAGE):$(SHA)

.PHONY: all build push clean-check

all: build push

# An image is built from a committed tree only (UI-8): the one that ran in
# December 2026 came from a working copy with files the repository excludes
# (commercial fonts) and could not be reproduced from any commit.
clean-check:
	@test -z "$$(git status --porcelain)" || { echo "Refusing to build: the working tree has uncommitted or untracked files."; git status --short; exit 1; }

# Tagged with the commit, which is also the release every error report names.
build: clean-check
	$(DOCKER) build . --build-arg NUXT_PUBLIC_RELEASE=$(SHA) -t $(IMGTAG)

push:
	$(DOCKER) push $(IMGTAG)
