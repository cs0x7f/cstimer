src = src
ifndef dest
	dest = dist
endif
ifndef destnpm
	destnpm = npm_export
endif
closure = lib/compiler.jar
compile = java -jar $(closure) --use_types_for_optimization --language_out STABLE --charset UTF-8 --strict_mode_input
isolation = --isolation_mode IIFE
advanced = -O ADVANCED
debugoff = --define='DEBUGM=false' --define='DEBUGWK=false'
sourcemap =
timerSrc = $(addprefix $(src)/js/, \
lib/utillib.js \
lib/forklocale.js \
lib/extloader.js \
lib/sha256.js \
lib/isaac.js \
lib/mathlib.js \
lib/grouplib.js \
lib/poly3dlib.js \
lib/pat3x3.js \
lib/sbtree.js \
lib/lzstring.js \
lib/min2phase.js \
lib/cubeutil.js \
lib/puzzlefactory.js \
kernel.js \
export.js \
logohint.js \
timer.js \
timer/input.js \
solver/ftocta.js \
solver/megaminx.js \
scramble/training_cases.js \
scramble/training.js \
scramble/scramble.js \
scramble/megascramble.js \
scramble/scramble_333_edit.js \
scramble/scramble_444.js \
scramble/scramble_sq1_new.js \
scramble/pyraminx.js \
scramble/skewb.js \
scramble/2x2x2.js \
scramble/gearcube.js \
scramble/1x3x3.js \
scramble/2x2x3.js \
scramble/clock.js \
scramble/333lse.js \
scramble/mgmlsll.js \
scramble/megaminx.js \
scramble/scramble_fto.js \
scramble/redi.js \
scramble/slide.js \
scramble/utilscramble.js \
lib/storage.js \
stats/timestat.js \
stats/timeagg.js \
stats/trend.js \
stats/distribution.js \
stats/stattool.js \
stats/hugestat.js \
stats/stats.js \
stats/dlystat.js \
stats/recons.js \
stats/trainstat.js \
tools/tools.js \
tools/image.js \
tools/cross.js \
tools/eoline.js \
tools/roux1.js \
tools/camera.js \
tools/pat3x3gen.js \
tools/metronome.js \
tools/syncseed.js \
tools/bldhelper.js \
shortcut.js \
help.js \
worker.js)

cache = $(addprefix $(dest)/, \
timer.php \
js/cstimer.js \
js/cstimer_ext.js \
css/style.css) $(langJS) $(langPHP)

timerExtSrc = $(addprefix $(src)/js/, \
lib/threemin.js \
lib/pnltri.js \
twisty/twisty.js \
twisty/twistynnn.js \
twisty/twistysq1.js \
twisty/twistyskb.js \
twisty/twistyclk.js \
twisty/twistypoly.js \
twisty/twistyreplay.js \
twisty/qcube.js \
twisty/qcubennn.js \
twisty/qcubeminx.js \
twisty/qcubeclk.js \
hardware/stackmat.js \
tools/stackmatutil.js \
timer/stackmat.js \
hardware/bluetooth.js \
hardware/giikercube.js \
hardware/gocube.js \
hardware/gancube.js \
hardware/moyucube.js \
hardware/moyu32cube.js \
hardware/qiyicube.js \
hardware/gantimer.js \
hardware/qiyitimer.js \
tools/bluetoothutil.js \
tools/gsolver.js \
tools/thistlethwaite.js \
timer/giiker.js \
timer/bttimer.js \
timer/virtual.js \
lib/sqlfile.js \
lib/tdconverter.js \
export_ext.js \
tools/onlinecomp.js \
tools/battle.js)

moduleSrc = $(addprefix $(src)/js/, \
lib/utillib.js \
lib/isaac.js \
lib/mathlib.js \
lib/grouplib.js \
lib/poly3dlib.js \
lib/pat3x3.js \
lib/min2phase.js \
lib/cubeutil.js \
solver/ftocta.js \
solver/megaminx.js \
scramble/scramble.js \
scramble/megascramble.js \
scramble/scramble_333_edit.js \
scramble/scramble_444.js \
scramble/scramble_sq1_new.js \
scramble/pyraminx.js \
scramble/skewb.js \
scramble/2x2x2.js \
scramble/gearcube.js \
scramble/1x3x3.js \
scramble/2x2x3.js \
scramble/clock.js \
scramble/333lse.js \
scramble/mgmlsll.js \
scramble/megaminx.js \
scramble/scramble_fto.js \
scramble/redi.js \
scramble/slide.js \
scramble/utilscramble.js \
tools/tools.js \
tools/image.js \
tools/cross.js \
worker.js)

cstimer = $(dest)/js/cstimer.js
cstimer_ext = $(dest)/js/cstimer_ext.js
cstimer_module = $(destnpm)/cstimer_module.js
compileChunks = $(compile) $(debugoff) $(sourcemap) --chunk cstimer:$(words $(timerSrc)) --chunk cstimer_ext:$(words $(timerExtSrc)):cstimer --chunk_output_path_prefix $(dest)/js/ --chunk_output_type GLOBAL_NAMESPACE $(timerSrc) $(timerExtSrc)
css = $(addprefix $(dest)/css/, $(shell ls $(src)/css))
langJS = $(addprefix $(dest)/lang/, $(shell ls $(src)/lang/ | grep .*\.js))
langSrc = $(addprefix $(src)/lang/, $(notdir $(langJS)))
langMain = $(firstword $(langJS))
langPHP = $(addprefix $(dest)/lang/, $(shell ls $(src)/lang/ | grep .*\.php))

version := $(shell git describe --tags --always 2>/dev/null || echo Unspecified)

all: $(cstimer) $(cstimer_ext) $(css) $(langJS) $(langPHP) version $(dest)/cache.manifest $(dest)/sw.js

src:
	@rm -f $(cstimer) $(cstimer_ext) $(cstimer).map $(cstimer_ext).map
	@$(MAKE) --no-print-directory \
		dest=$(dest) \
		debugoff="--define='DEBUGM=true' --define='DEBUGWK=false'" \
		sourcemap="--create_source_map %outname%.map --source_map_include_content --chunk_wrapper 'cstimer:%output%%n%//# sourceMappingURL=%basename%.map%n%' --chunk_wrapper 'cstimer_ext:%output%%n%//# sourceMappingURL=%basename%.map%n%'" \
		all

module: $(cstimer_module)

version: $(langPHP)
	@echo "Build Version: $(version)"
	@sed -i 's/\$$version = "[^"]*"/\$$version = "$(version)"/g' $(dest)/lang/langDet.php

clean:
	rm -f $(cstimer) $(cstimer_ext) $(css) $(langJS) $(langPHP)

local:
	node scripts/build.mjs
ifeq ($(GITHUB_ACTIONS),true)
	npm install --no-save --ignore-scripts playwright-core@1.66.1
	node scripts/check.mjs
endif

local-php: all
	mkdir -p $(dest)/local/js $(dest)/local/css
	php -d include_path=$(dest) $(dest)/timer.php | sed "s/.*manifest.*//g" > $(dest)/local/index.html
	cp $(dest)/js/jquery.min.js $(dest)/local/js/jquery.min.js
	cp $(dest)/js/cstimer.js $(dest)/local/js/cstimer.js
	cp $(dest)/js/cstimer_ext.js $(dest)/local/js/cstimer_ext.js
	cp $(dest)/css/style.css $(dest)/local/css/style.css

check: $(timerExtSrc) $(timerSrc)
	@$(compile) --externs experiment/checkwrap.js $(src)/lang/en-us.js $(timerSrc) $(timerExtSrc) -O ADVANCED --checks-only --jscomp_off checkTypes

$(cstimer): $(timerSrc) $(timerExtSrc)
	@echo $@ $(cstimer_ext)
	@$(compileChunks)
	@touch $(cstimer) $(cstimer_ext)

$(cstimer_ext): $(cstimer)
	@test -f $@ || ($(compileChunks) && touch $(cstimer) $(cstimer_ext))

$(cstimer_module): $(moduleSrc)
	@echo $@
	@$(compile) $(debugoff) $(moduleSrc) $(isolation) --define='ISCSTIMER=false' --js_output_file $(cstimer_module)

$(css): $(dest)/css/%.css: $(src)/css/%.css
	@echo $@
	@cp $< $@

$(langPHP): $(dest)/lang/%: $(src)/lang/%
	@echo $@
	@cp $< $@

$(langMain): $(langSrc)
	@echo $@
	@mkdir -p $(dest)/lang
	@i=0; for f in $(langSrc); do \
		b=$${f##*/}; \
		pfx=_LX$${i}_; i=$$((i+1)); \
		printf '__LB__("%s","%s");\n' "$$pfx" "$$b"; \
		sed "s/^var /var $${pfx}/" "$$f"; \
	done | $(compile) --js - | sed 's/__LB__/\n__LB__/g' | \
	awk -v outdir="$(dest)/lang" '\
		/^__LB__\(/ { split($$0, a, "\""); pfx = a[2]; path = outdir "/" a[4]; next } \
		path { gsub(pfx, ""); print > path }'

$(filter-out $(langMain),$(langJS)): $(langMain)

$(dest)/cache.manifest: $(cache) version
	@echo $@
	@sed -i '$$d' $@
	@echo -n \# MD5= >> $@
	@cat $(cache) | md5sum | awk '{print $$1}' >> $@

$(dest)/sw.js: $(cache) version
	@echo $@
	@sed -i '$$d' $@
	@echo 'var CACHE_NAME = "cstimer_cache_'`cat $(cache) | md5sum | awk '{print $$1}'`'";' >> $@

.PHONY: all clean version check src local local-php
