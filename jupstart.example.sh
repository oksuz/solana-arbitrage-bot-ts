#!/bin/sh

exec ./jupiter-swap-api \
--rpc-url http://localhost:11001 \
--yellowstone-grpc-endpoint http://localhost:10010 \
--yellowstone-grpc-enable-ping \
--allow-circular-arbitrage \
--host 0.0.0.0 \
--port 20999 \
--metrics-port 20998 \
--enable-add-market \
--total-thread-count 8 \
--webserver-thread-count 8 \
--update-thread-count 8 \
--market-mode remote \
--market-cache 'https://cache.jup.ag/markets?v=4' \
--filter-markets-with-mints So11111111111111111111111111111111111111112,EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v,2zMMhcVQEXDtdE6vsFS7S7D5oUodfJHE8vd1gnBouauv
