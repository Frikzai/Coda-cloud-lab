FROM public.ecr.aws/docker/library/php:8.4-apache
# Same Fargate task as the shop: port 80 is already taken
RUN sed -i 's/^Listen 80$/Listen 8080/' /etc/apache2/ports.conf \
 && sed -i 's/:80>/:8080>/' /etc/apache2/sites-available/000-default.conf
COPY --chown=www-data:www-data . /var/www/html/
