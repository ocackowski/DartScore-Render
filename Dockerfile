FROM dart:stable AS build
WORKDIR /app
COPY lib/board.dart lib/match.dart ./lib/
COPY server/server.dart ./server/
COPY web ./web/
RUN dart compile exe server/server.dart -o /app/dart-score-server

FROM scratch
COPY --from=build /runtime/ /
COPY --from=build /app/dart-score-server /app/server
COPY --from=build /app/web /app/web
EXPOSE 10000
CMD ["/app/server"]

