UUID = gnome-gui-control@luancomputacao
BUNDLE = $(UUID).shell-extension.zip
EXT_DIR = $(HOME)/.local/share/gnome-shell/extensions/$(UUID)

.PHONY: all compile-schemas pack install uninstall enable disable clean

all: compile-schemas

compile-schemas:
	glib-compile-schemas schemas/

pack: compile-schemas
	rm -f $(BUNDLE)
	zip -r $(BUNDLE) \
		metadata.json \
		extension.js \
		commands.js \
		themes.js \
		liquid.js \
		updater.js \
		prefs.js \
		stylesheet.css \
		schemas/

install: pack
	gnome-extensions install --force $(BUNDLE)

uninstall:
	rm -rf $(EXT_DIR)

enable:
	gnome-extensions enable $(UUID)

disable:
	gnome-extensions disable $(UUID)

clean:
	rm -f $(BUNDLE) schemas/gschemas.compiled
