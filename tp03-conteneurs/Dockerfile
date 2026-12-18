FROM public.ecr.aws/docker/library/php:8.3-apache
ARG STUDENT=toi
ARG VERSION=dev
RUN printf '%s' "$STUDENT" > /etc/codashop-student && printf '%s' "$VERSION" > /etc/codashop-version
COPY --chown=www-data:www-data . /var/www/html/
