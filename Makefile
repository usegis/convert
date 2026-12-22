.PHONY: lint test check serve

lint:
	npm run lint

test:
	npm test

check:
	npm run check --silent

serve:
	python3 -m http.server 8321 -d public
