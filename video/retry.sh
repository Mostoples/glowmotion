#!/bin/bash
# the shared machine runs out of commit memory at times: retry
for i in 1 2 3 4 5 6 7 8; do "$@" && exit 0; echo "retry $i"; sleep 15; done; exit 1
