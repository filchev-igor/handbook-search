# Development image: PHP-FPM with the code mounted from the host. The production image comes in stage 10.
FROM composer:2.11.4 AS composer

FROM php:8.5.14-fpm-alpine

# libpq stays for the running extension; the headers are needed only while it is built.
RUN apk add --no-cache libpq \
  && apk add --no-cache --virtual .build-dependencies $PHPIZE_DEPS postgresql-dev \
  && docker-php-ext-install -j"$(nproc)" pdo_pgsql \
  && apk del .build-dependencies \
  && mv "$PHP_INI_DIR/php.ini-production" "$PHP_INI_DIR/php.ini"

COPY --from=composer /usr/bin/composer /usr/local/bin/composer
COPY docker/php.ini $PHP_INI_DIR/conf.d/zz-handbook.ini
COPY docker/php-fpm.conf /usr/local/etc/php-fpm.d/zz-handbook.conf

WORKDIR /app

# compose sets the user of the host, so files that Composer writes belong to them and not to root.
USER www-data

# A wrong setting stops the container at once with its name, not the first request.
CMD ["sh", "-c", "php artisan handbook:check-config && exec php-fpm"]
