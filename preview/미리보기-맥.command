#!/bin/bash
# 맥에서 미리 보기: 이 파일을 더블클릭 (창을 닫으면 멈춤)
cd "$(dirname "$0")/.." || exit 1
(sleep 1; open http://localhost:8000) &
python3 -m http.server 8000
