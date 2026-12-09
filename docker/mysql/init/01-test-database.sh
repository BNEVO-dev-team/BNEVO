#!/bin/bash
# Exécuté par l'image MySQL au premier démarrage du volume uniquement.
# Donne à l'utilisateur de l'application les droits sur les bases de test
# (bnevo_test, bnevo_test1… : suffixe « _test » ajouté par Doctrine en environnement test).
set -e

mysql -uroot -p"${MYSQL_ROOT_PASSWORD}" <<SQL
GRANT ALL PRIVILEGES ON \`${MYSQL_DATABASE}\_test%\`.* TO '${MYSQL_USER}'@'%';
FLUSH PRIVILEGES;
SQL
