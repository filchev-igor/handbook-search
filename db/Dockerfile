# Flyway with the migrations inside: the same version as the code of the apps, and the server needs no copy of the repository.
# Development mounts the files instead (docker-compose.yml).
FROM flyway/flyway:13.15.0-alpine@sha256:56ecd1448d433845255ef64c7f467bc549c6ede036dcdd25761e8b1f6598662d

COPY run-flyway.sh /flyway/run-flyway.sh
COPY migrations /flyway/sql

# Nothing here needs root. A number, because the image has no user for it.
USER 1000

# Checks the password of handbook_reader, then starts Flyway.
ENTRYPOINT ["sh", "/flyway/run-flyway.sh"]
CMD ["migrate"]
