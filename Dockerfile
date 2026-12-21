FROM dart:stable AS build
WORKDIR /app
COPY lib/lib/board.dart lib/match.dart ./lib/
COPY server/server.dart ./server/
RUN dart compile exe server/server.dart -o /app/dart-score-server

FROM scratch
COPY --from=build /runtime/ /
COPY --from=build /app/dart-score-server /app/server
EXPOSE 10000
CMD ["/app/server"]
