# Two images: `development` (docker-compose.yml, the code is mounted from the host) and `production`
# (compose.production.yml, the code is inside). Both stand on the same PHP.
#
# The digest after the tag names one exact image: a tag can be moved to another one, a digest cannot.
# Dependabot updates both.
FROM composer:2.11.4@sha256:e9b7acaf51666397cca0df2e570b7e1bf01a3bb8154737244025b6e215baaa0e AS composer

FROM php:8.5.14-fpm-alpine@sha256:5773ad51c021843cfb14c27c52b65ac090eb246ff49e46431379dee1b4cefe9c AS base

# libpq stays for the running extension; the headers are needed only while it is built.
RUN apk add --no-cache libpq \
  && apk add --no-cache --virtual .build-dependencies $PHPIZE_DEPS postgresql-dev \
  && docker-php-ext-install -j"$(nproc)" pdo_pgsql \
  && apk del .build-dependencies \
  && mv "$PHP_INI_DIR/php.ini-production" "$PHP_INI_DIR/php.ini"

COPY docker/php.ini $PHP_INI_DIR/conf.d/zz-handbook.ini
COPY docker/php-fpm.conf /usr/local/etc/php-fpm.d/zz-handbook.conf

WORKDIR /app

# A wrong setting stops the container at once with its name, not the first request.
CMD ["sh", "-c", "php artisan handbook:check-config && exec php-fpm"]

FROM base AS development

COPY --from=composer /usr/bin/composer /usr/local/bin/composer

# compose sets the user of the host, so files that Composer writes belong to them and not to root.
USER www-data

# The packages without those for the tests, and the list of all classes.
FROM base AS dependencies

COPY --from=composer /usr/bin/composer /usr/local/bin/composer
# First only the lockfile: a change of our code does not download the packages again.
COPY composer.json composer.lock ./
RUN composer install --no-dev --no-interaction --no-progress --no-scripts --no-autoloader
COPY . .
# It also runs `artisan package:discover`, which fills bootstrap/cache; the running container cannot write there.
RUN composer dump-autoload --no-dev --optimize --no-interaction

# The last one, so it is also what a build without a target makes.
FROM base AS production

COPY docker/php-production.ini $PHP_INI_DIR/conf.d/zz-production.ini
# The files belong to root, so the process cannot change its own code.
COPY --from=dependencies /app /app

USER www-data
