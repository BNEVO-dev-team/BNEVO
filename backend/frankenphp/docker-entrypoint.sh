#!/bin/sh
set -e

if [ "$1" = 'frankenphp' ] || [ "$1" = 'php' ] || [ "$1" = 'bin/console' ]; then

	# .env n'est pas versionné (le .gitignore racine exclut .env*) : sur un clone neuf,
	# le créer à partir de .env.example, sinon Symfony refuse de démarrer.
	# Avant composer install, dont les scripts lancent déjà bin/console.
	if [ ! -f .env ] && [ -f .env.example ]; then
		echo 'Aucun .env : copie de .env.example'
		cp .env.example .env
	fi

	if [ -z "$(ls -A 'vendor/' 2>/dev/null)" ]; then
		composer install --prefer-dist --no-progress --no-interaction
	fi

	# Display information about the current project
	# Or about an error in project initialization
	php bin/console -V

	if grep -q ^DATABASE_URL= .env; then
		echo 'Waiting for database to be ready...'
		ATTEMPTS_LEFT_TO_REACH_DATABASE=60
		until [ $ATTEMPTS_LEFT_TO_REACH_DATABASE -eq 0 ] || DATABASE_ERROR=$(php bin/console dbal:run-sql -q "SELECT 1" 2>&1); do
			if [ $? -eq 255 ]; then
				# If the Doctrine command exits with 255, an unrecoverable error occurred
				ATTEMPTS_LEFT_TO_REACH_DATABASE=0
				break
			fi
			sleep 1
			ATTEMPTS_LEFT_TO_REACH_DATABASE=$((ATTEMPTS_LEFT_TO_REACH_DATABASE - 1))
			echo "Still waiting for database to be ready... Or maybe the database is not reachable. $ATTEMPTS_LEFT_TO_REACH_DATABASE attempts left."
		done

		if [ $ATTEMPTS_LEFT_TO_REACH_DATABASE -eq 0 ]; then
			echo 'The database is not up or not reachable:'
			echo "$DATABASE_ERROR"
			exit 1
		else
			echo 'The database is now ready and reachable'
		fi

		# Les migrations sont dans src/Migrations (voir config/packages/doctrine_migrations.yaml)
		if find ./src/Migrations -iname '*.php' -print -quit | grep --quiet .; then
			php bin/console doctrine:migrations:migrate --no-interaction --all-or-nothing
		fi
	fi

	# Construire le cache Symfony en CLI (sans limite de temps) avant d'accepter des requêtes :
	# sous Windows, le premier build à travers le volume partagé dépasse les 30 s de max_execution_time
	# et la première requête HTTP finit en 500 (MaxExecutionTimeError).
	php bin/console cache:warmup

	echo 'PHP app ready!'
fi

exec docker-php-entrypoint "$@"
