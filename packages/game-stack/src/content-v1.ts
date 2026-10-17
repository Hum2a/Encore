import type { Difficulty } from '@encore/engine-core';
import type { StackNode, TechnologyKind } from './types.js';

// Published v1: ids, placement, bands and row order are immutable. Additions need v2.
// An editorial ecosystem map, not a claim of historical or implementation ancestry.
const nodes: StackNode[] = [];
function group(id: string, name: string, parentId: string | null) {
  nodes.push({ id, name, parentId, kind: 'group', aliases: [] });
}
function tech(parentId: string, kind: TechnologyKind, difficulty: Difficulty, rows: string) {
  for (const row of rows.trim().split('\n')) {
    const [id, name, url, ...aliases] = row.trim().split('|');
    if (!id || !name || !url) throw new Error('Invalid Stack content row');
    nodes.push({ id, name, parentId, kind, difficulty, url, aliases });
  }
}
group('software', 'Software', null);
group('web', 'Web language ecosystems', 'software');
tech(
  'web',
  'language',
  'easy',
  `javascript|JavaScript|https://developer.mozilla.org/en-US/docs/Web/JavaScript|JS|ECMAScript
typescript|TypeScript|https://www.typescriptlang.org/|TS`,
);
group('js-ui', 'UI libraries and frameworks', 'javascript');
tech(
  'js-ui',
  'library',
  'easy',
  `react|React|https://react.dev/|React.js|ReactJS
jquery|jQuery|https://jquery.com/`,
);
tech(
  'js-ui',
  'framework',
  'easy',
  `vue|Vue|https://vuejs.org/|Vue.js|VueJS
angular|Angular|https://angular.dev/
svelte|Svelte|https://svelte.dev/`,
);
tech(
  'js-ui',
  'library',
  'hard',
  `preact|Preact|https://preactjs.com/
solid|Solid|https://www.solidjs.com/|SolidJS
lit|Lit|https://lit.dev/
alpine|Alpine.js|https://alpinejs.dev/|Alpine`,
);
group('react-frameworks', 'React frameworks', 'react');
tech(
  'react-frameworks',
  'framework',
  'medium',
  `nextjs|Next.js|https://nextjs.org/|NextJS|Next
remix|Remix|https://remix.run/
gatsby|Gatsby|https://www.gatsbyjs.com/
react-native|React Native|https://reactnative.dev/|RN`,
);
group('react-native-frameworks', 'React Native frameworks', 'react-native');
tech('react-native-frameworks', 'framework', 'medium', `expo|Expo|https://expo.dev/`);
group('react-libraries', 'React companion libraries', 'react');
tech(
  'react-libraries',
  'library',
  'medium',
  `redux|Redux|https://redux.js.org/
zustand|Zustand|https://zustand.docs.pmnd.rs/
react-router|React Router|https://reactrouter.com/
tanstack-query|TanStack Query|https://tanstack.com/query|React Query
react-hook-form|React Hook Form|https://react-hook-form.com/`,
);
group('vue-frameworks', 'Vue frameworks and libraries', 'vue');
tech('vue-frameworks', 'framework', 'medium', `nuxt|Nuxt|https://nuxt.com/|Nuxt.js`);
tech(
  'vue-frameworks',
  'library',
  'hard',
  `pinia|Pinia|https://pinia.vuejs.org/
vue-router|Vue Router|https://router.vuejs.org/`,
);
group('svelte-frameworks', 'Svelte frameworks', 'svelte');
tech('svelte-frameworks', 'framework', 'medium', `sveltekit|SvelteKit|https://svelte.dev/docs/kit`);
group('js-server', 'Server frameworks', 'javascript');
tech(
  'js-server',
  'framework',
  'easy',
  `express|Express|https://expressjs.com/|Express.js|ExpressJS`,
);
tech(
  'js-server',
  'framework',
  'medium',
  `fastify|Fastify|https://fastify.dev/
koa|Koa|https://koajs.com/
hono|Hono|https://hono.dev/
astro|Astro|https://astro.build/
eleventy|Eleventy|https://www.11ty.dev/|11ty`,
);
group('ts-frameworks', 'TypeScript-first frameworks and libraries', 'typescript');
tech(
  'ts-frameworks',
  'framework',
  'medium',
  `nestjs|NestJS|https://nestjs.com/|Nest.js
analog|Analog|https://analogjs.org/`,
);
tech(
  'ts-frameworks',
  'library',
  'medium',
  `prisma|Prisma|https://www.prisma.io/
drizzle|Drizzle ORM|https://orm.drizzle.team/|Drizzle
zod|Zod|https://zod.dev/
trpc|tRPC|https://trpc.io/`,
);
group('js-runtime', 'JavaScript runtimes', 'javascript');
tech('js-runtime', 'runtime', 'easy', `nodejs|Node.js|https://nodejs.org/|Node|NodeJS`);
tech(
  'js-runtime',
  'runtime',
  'medium',
  `deno|Deno|https://deno.com/
bun|Bun|https://bun.sh/`,
);
group('js-build', 'Build and package tools', 'javascript');
tech('js-build', 'tool', 'easy', `npm|npm|https://www.npmjs.com/`);
tech(
  'js-build',
  'tool',
  'medium',
  `yarn|Yarn|https://yarnpkg.com/
pnpm|pnpm|https://pnpm.io/
vite|Vite|https://vite.dev/
webpack|webpack|https://webpack.js.org/
rollup|Rollup|https://rollupjs.org/
esbuild|esbuild|https://esbuild.github.io/
eslint|ESLint|https://eslint.org/
prettier|Prettier|https://prettier.io/`,
);
tech(
  'js-build',
  'compiler',
  'medium',
  `babel|Babel|https://babeljs.io/
swc|SWC|https://swc.rs/`,
);
group('js-test', 'Testing tools', 'javascript');
tech(
  'js-test',
  'tool',
  'medium',
  `jest|Jest|https://jestjs.io/
vitest|Vitest|https://vitest.dev/
mocha|Mocha|https://mochajs.org/
cypress|Cypress|https://www.cypress.io/
playwright|Playwright|https://playwright.dev/`,
);
group('js-data', 'Visualisation and utility libraries', 'javascript');
tech(
  'js-data',
  'library',
  'medium',
  `d3|D3|https://d3js.org/|D3.js
threejs|Three.js|https://threejs.org/|ThreeJS
lodash|Lodash|https://lodash.com/
axios|Axios|https://axios-http.com/
rxjs|RxJS|https://rxjs.dev/
chartjs|Chart.js|https://www.chartjs.org/|ChartJS`,
);
group('dynamic', 'Dynamic language ecosystems', 'software');
tech(
  'dynamic',
  'language',
  'easy',
  `python|Python|https://www.python.org/|py
ruby|Ruby|https://www.ruby-lang.org/
php|PHP|https://www.php.net/
lua|Lua|https://www.lua.org/
perl|Perl|https://www.perl.org/`,
);
group('py-web', 'Web frameworks', 'python');
tech(
  'py-web',
  'framework',
  'easy',
  `django|Django|https://www.djangoproject.com/
flask|Flask|https://flask.palletsprojects.com/
fastapi|FastAPI|https://fastapi.tiangolo.com/`,
);
tech(
  'py-web',
  'framework',
  'hard',
  `pyramid|Pyramid|https://trypyramid.com/
tornado|Tornado|https://www.tornadoweb.org/
sanic|Sanic|https://sanic.dev/
bottle|Bottle|https://bottlepy.org/`,
);
group('py-data', 'Scientific computing and data', 'python');
tech(
  'py-data',
  'library',
  'easy',
  `numpy|NumPy|https://numpy.org/
pandas|pandas|https://pandas.pydata.org/
matplotlib|Matplotlib|https://matplotlib.org/`,
);
tech(
  'py-data',
  'library',
  'medium',
  `scipy|SciPy|https://scipy.org/
seaborn|seaborn|https://seaborn.pydata.org/
polars|Polars|https://pola.rs/
sympy|SymPy|https://www.sympy.org/
plotly|Plotly.py|https://plotly.com/python/|Plotly`,
);
group('py-ml', 'Machine learning', 'python');
tech(
  'py-ml',
  'framework',
  'easy',
  `pytorch|PyTorch|https://pytorch.org/
tensorflow|TensorFlow|https://www.tensorflow.org/`,
);
tech(
  'py-ml',
  'library',
  'medium',
  `keras|Keras|https://keras.io/
scikit-learn|scikit-learn|https://scikit-learn.org/|sklearn
jax|JAX|https://jax.readthedocs.io/
transformers|Transformers|https://huggingface.co/docs/transformers|Hugging Face Transformers`,
);
group('py-app', 'Application and automation libraries', 'python');
tech(
  'py-app',
  'library',
  'medium',
  `requests|Requests|https://requests.readthedocs.io/
beautifulsoup|Beautiful Soup|https://www.crummy.com/software/BeautifulSoup/|bs4|BeautifulSoup
sqlalchemy|SQLAlchemy|https://www.sqlalchemy.org/
pydantic|Pydantic|https://docs.pydantic.dev/
pillow|Pillow|https://python-pillow.org/
pygame|pygame|https://www.pygame.org/
celery|Celery|https://docs.celeryq.dev/`,
);
tech(
  'py-app',
  'framework',
  'medium',
  `streamlit|Streamlit|https://streamlit.io/
scrapy|Scrapy|https://scrapy.org/`,
);
group('py-tool', 'Python development tools', 'python');
tech(
  'py-tool',
  'tool',
  'medium',
  `pip|pip|https://pip.pypa.io/
poetry|Poetry|https://python-poetry.org/
uv|uv|https://docs.astral.sh/uv/
ruff|Ruff|https://docs.astral.sh/ruff/
black|Black|https://black.readthedocs.io/
pytest|pytest|https://docs.pytest.org/
mypy|mypy|https://mypy.readthedocs.io/
jupyter|Jupyter|https://jupyter.org/`,
);
group('py-runtime', 'Python implementations', 'python');
tech(
  'py-runtime',
  'runtime',
  'hard',
  `cpython|CPython|https://github.com/python/cpython
pypy|PyPy|https://pypy.org/
micropython|MicroPython|https://micropython.org/`,
);
group('ruby-web', 'Ruby web frameworks', 'ruby');
tech('ruby-web', 'framework', 'easy', `rails|Ruby on Rails|https://rubyonrails.org/|Rails|RoR`);
tech(
  'ruby-web',
  'framework',
  'hard',
  `sinatra|Sinatra|https://sinatrarb.com/
hanami|Hanami|https://hanamirb.org/`,
);
group('ruby-tools', 'Ruby development tools', 'ruby');
tech(
  'ruby-tools',
  'tool',
  'medium',
  `bundler|Bundler|https://bundler.io/
rspec|RSpec|https://rspec.info/
rubocop|RuboCop|https://rubocop.org/`,
);
group('php-web', 'PHP frameworks', 'php');
tech('php-web', 'framework', 'easy', `laravel|Laravel|https://laravel.com/`);
tech(
  'php-web',
  'framework',
  'medium',
  `symfony|Symfony|https://symfony.com/
codeigniter|CodeIgniter|https://codeigniter.com/
cakephp|CakePHP|https://cakephp.org/`,
);
group('php-tools', 'PHP development tools', 'php');
tech(
  'php-tools',
  'tool',
  'medium',
  `composer|Composer|https://getcomposer.org/
phpunit|PHPUnit|https://phpunit.de/`,
);
group('lua-tools', 'Lua frameworks and implementations', 'lua');
tech('lua-tools', 'framework', 'hard', `love|LÖVE|https://love2d.org/|Love2D`);
tech('lua-tools', 'runtime', 'hard', `luajit|LuaJIT|https://luajit.org/`);
group('perl-tools', 'Perl frameworks and tools', 'perl');
tech(
  'perl-tools',
  'framework',
  'hard',
  `mojolicious|Mojolicious|https://mojolicious.org/
catalyst|Catalyst|https://www.catalystframework.org/`,
);
group('native', 'Native language ecosystems', 'software');
tech(
  'native',
  'language',
  'easy',
  `c|C|https://www.iso.org/standard/82075.html
cpp|C++|https://isocpp.org/|cpp|cplusplus
rust|Rust|https://www.rust-lang.org/|rs
go|Go|https://go.dev/|Golang
swift|Swift|https://www.swift.org/`,
);
tech(
  'native',
  'language',
  'medium',
  `zig|Zig|https://ziglang.org/
objective-c|Objective-C|https://developer.apple.com/library/archive/documentation/Cocoa/Conceptual/ProgrammingWithObjectiveC/Introduction/Introduction.html|ObjC`,
);
tech(
  'native',
  'language',
  'hard',
  `d|D|https://dlang.org/|Dlang
nim|Nim|https://nim-lang.org/
fortran|Fortran|https://fortran-lang.org/
ada|Ada|https://ada-lang.io/
pascal|Pascal|https://www.freepascal.org/`,
);
group('c-libraries', 'C libraries and frameworks', 'c');
tech(
  'c-libraries',
  'library',
  'medium',
  `sdl|SDL|https://www.libsdl.org/|Simple DirectMedia Layer
gtk|GTK|https://www.gtk.org/
glib|GLib|https://docs.gtk.org/glib/
libuv|libuv|https://libuv.org/
openssl|OpenSSL|https://www.openssl.org/`,
);
group('cpp-libraries', 'C++ libraries and frameworks', 'cpp');
tech('cpp-libraries', 'framework', 'medium', `qt|Qt|https://www.qt.io/`);
tech(
  'cpp-libraries',
  'library',
  'medium',
  `boost|Boost|https://www.boost.org/
opencv|OpenCV|https://opencv.org/
eigen|Eigen|https://eigen.tuxfamily.org/
sfml|SFML|https://www.sfml-dev.org/`,
);
group('rust-web', 'Rust web frameworks', 'rust');
tech(
  'rust-web',
  'framework',
  'medium',
  `axum|Axum|https://github.com/tokio-rs/axum
actix|Actix Web|https://actix.rs/|Actix
rocket|Rocket|https://rocket.rs/`,
);
group('rust-libraries', 'Rust libraries and tools', 'rust');
tech(
  'rust-libraries',
  'library',
  'medium',
  `tokio|Tokio|https://tokio.rs/
serde|Serde|https://serde.rs/
clap|Clap|https://docs.rs/clap/`,
);
tech(
  'rust-libraries',
  'tool',
  'medium',
  `cargo|Cargo|https://doc.rust-lang.org/cargo/
clippy|Clippy|https://doc.rust-lang.org/clippy/`,
);
tech('rust-libraries', 'compiler', 'hard', `rustc|rustc|https://doc.rust-lang.org/rustc/`);
group('go-web', 'Go web frameworks', 'go');
tech(
  'go-web',
  'framework',
  'medium',
  `gin|Gin|https://gin-gonic.com/
echo|Echo|https://echo.labstack.com/
fiber|Fiber|https://gofiber.io/`,
);
group('go-libraries', 'Go libraries and tools', 'go');
tech(
  'go-libraries',
  'library',
  'hard',
  `gorm|GORM|https://gorm.io/
cobra|Cobra|https://cobra.dev/`,
);
tech('go-libraries', 'tool', 'hard', `gofmt|gofmt|https://pkg.go.dev/cmd/gofmt`);
group('swift-frameworks', 'Swift frameworks', 'swift');
tech(
  'swift-frameworks',
  'framework',
  'medium',
  `swiftui|SwiftUI|https://developer.apple.com/xcode/swiftui/
vapor|Vapor|https://vapor.codes/`,
);
group('jvm', 'JVM language ecosystems', 'software');
tech(
  'jvm',
  'language',
  'easy',
  `java|Java|https://dev.java/
kotlin|Kotlin|https://kotlinlang.org/`,
);
tech(
  'jvm',
  'language',
  'medium',
  `scala|Scala|https://www.scala-lang.org/
clojure|Clojure|https://clojure.org/
groovy|Groovy|https://groovy-lang.org/`,
);
group('java-web', 'Java application frameworks', 'java');
tech('java-web', 'framework', 'easy', `spring|Spring|https://spring.io/`);
group('spring-frameworks', 'Spring projects', 'spring');
tech(
  'spring-frameworks',
  'framework',
  'medium',
  `spring-boot|Spring Boot|https://spring.io/projects/spring-boot
spring-security|Spring Security|https://spring.io/projects/spring-security`,
);
tech(
  'java-web',
  'framework',
  'medium',
  `quarkus|Quarkus|https://quarkus.io/
micronaut|Micronaut|https://micronaut.io/`,
);
group('java-libraries', 'Java libraries and tools', 'java');
tech(
  'java-libraries',
  'library',
  'medium',
  `hibernate|Hibernate ORM|https://hibernate.org/orm/|Hibernate
junit|JUnit|https://junit.org/
mockito|Mockito|https://site.mockito.org/`,
);
tech('java-libraries', 'tool', 'medium', `maven|Apache Maven|https://maven.apache.org/|Maven`);
tech(
  'java-libraries',
  'compiler',
  'hard',
  `javac|javac|https://docs.oracle.com/en/java/javase/25/docs/specs/man/javac.html`,
);
group('kotlin-frameworks', 'Kotlin frameworks', 'kotlin');
tech(
  'kotlin-frameworks',
  'framework',
  'medium',
  `ktor|Ktor|https://ktor.io/
compose|Compose Multiplatform|https://www.jetbrains.com/compose-multiplatform/`,
);
group('scala-frameworks', 'Scala libraries and frameworks', 'scala');
tech(
  'scala-frameworks',
  'framework',
  'hard',
  `play|Play Framework|https://www.playframework.com/|Play
akka|Akka|https://akka.io/`,
);
tech(
  'scala-frameworks',
  'library',
  'hard',
  `cats|Cats|https://typelevel.org/cats/
zio|ZIO|https://zio.dev/`,
);
group('dotnet', '.NET language ecosystems', 'software');
tech(
  'dotnet',
  'language',
  'easy',
  `csharp|C#|https://learn.microsoft.com/en-us/dotnet/csharp/|csharp|c sharp`,
);
tech(
  'dotnet',
  'language',
  'medium',
  `fsharp|F#|https://fsharp.org/|fsharp|f sharp
visual-basic|Visual Basic|https://learn.microsoft.com/en-us/dotnet/visual-basic/|VB.NET|VB`,
);
group('csharp-frameworks', 'C# frameworks', 'csharp');
tech(
  'csharp-frameworks',
  'framework',
  'medium',
  `aspnet|ASP.NET Core|https://learn.microsoft.com/en-us/aspnet/core/|ASP.NET
blazor|Blazor|https://dotnet.microsoft.com/en-us/apps/aspnet/web-apps/blazor
entity-framework|Entity Framework Core|https://learn.microsoft.com/en-us/ef/core/|EF Core
maui|.NET MAUI|https://dotnet.microsoft.com/en-us/apps/maui|MAUI
avalonia|Avalonia|https://avaloniaui.net/`,
);
group('csharp-tools', 'C# libraries and compilers', 'csharp');
tech(
  'csharp-tools',
  'library',
  'hard',
  `dapper|Dapper|https://github.com/DapperLib/Dapper
nunit|NUnit|https://nunit.org/
xunit|xUnit.net|https://xunit.net/|xunit`,
);
tech('csharp-tools', 'compiler', 'hard', `roslyn|Roslyn|https://github.com/dotnet/roslyn`);
group('functional', 'Functional language ecosystems', 'software');
tech(
  'functional',
  'language',
  'medium',
  `elixir|Elixir|https://elixir-lang.org/
erlang|Erlang|https://www.erlang.org/
haskell|Haskell|https://www.haskell.org/
ocaml|OCaml|https://ocaml.org/
elm|Elm|https://elm-lang.org/`,
);
tech(
  'functional',
  'language',
  'hard',
  `racket|Racket|https://racket-lang.org/
common-lisp|Common Lisp|https://common-lisp.net/|CL
scheme|Scheme|https://www.scheme.org/
purescript|PureScript|https://www.purescript.org/`,
);
group('elixir-frameworks', 'Elixir frameworks', 'elixir');
tech(
  'elixir-frameworks',
  'framework',
  'medium',
  `phoenix|Phoenix|https://www.phoenixframework.org/`,
);
group('phoenix-libraries', 'Phoenix libraries', 'phoenix');
tech(
  'phoenix-libraries',
  'library',
  'hard',
  `liveview|Phoenix LiveView|https://hexdocs.pm/phoenix_live_view/|LiveView`,
);
group('elixir-libraries', 'Elixir libraries and tools', 'elixir');
tech('elixir-libraries', 'library', 'hard', `ecto|Ecto|https://hexdocs.pm/ecto/`);
tech('elixir-libraries', 'tool', 'hard', `mix|Mix|https://hexdocs.pm/mix/`);
group('haskell-tools', 'Haskell tools', 'haskell');
tech(
  'haskell-tools',
  'compiler',
  'hard',
  `ghc|GHC|https://www.haskell.org/ghc/|Glasgow Haskell Compiler`,
);
tech('haskell-tools', 'tool', 'hard', `cabal|Cabal|https://www.haskell.org/cabal/`);
group('ocaml-tools', 'OCaml tools', 'ocaml');
tech(
  'ocaml-tools',
  'tool',
  'hard',
  `opam|opam|https://opam.ocaml.org/
dune|Dune|https://dune.build/`,
);
group('data', 'Data and query language ecosystems', 'software');
tech(
  'data',
  'language',
  'easy',
  `sql|SQL|https://www.iso.org/standard/76583.html
r|R|https://www.r-project.org/`,
);
tech(
  'data',
  'language',
  'medium',
  `julia|Julia|https://julialang.org/
matlab|MATLAB|https://www.mathworks.com/products/matlab.html
graphql|GraphQL|https://graphql.org/`,
);
tech(
  'data',
  'language',
  'hard',
  `prolog|Prolog|https://www.swi-prolog.org/
cypher|Cypher|https://neo4j.com/docs/cypher-manual/current/`,
);
group('sql-engines', 'SQL database tools', 'sql');
tech(
  'sql-engines',
  'tool',
  'easy',
  `postgresql|PostgreSQL|https://www.postgresql.org/|Postgres
mysql|MySQL|https://www.mysql.com/
sqlite|SQLite|https://sqlite.org/`,
);
tech(
  'sql-engines',
  'tool',
  'medium',
  `mariadb|MariaDB|https://mariadb.org/
duckdb|DuckDB|https://duckdb.org/`,
);
group('r-libraries', 'R libraries', 'r');
tech(
  'r-libraries',
  'library',
  'medium',
  `ggplot2|ggplot2|https://ggplot2.tidyverse.org/
dplyr|dplyr|https://dplyr.tidyverse.org/
tidyr|tidyr|https://tidyr.tidyverse.org/`,
);
tech('r-libraries', 'framework', 'hard', `shiny|Shiny|https://shiny.posit.co/`);
group('julia-libraries', 'Julia libraries', 'julia');
tech(
  'julia-libraries',
  'library',
  'hard',
  `flux|Flux.jl|https://fluxml.ai/|Flux
dataframes|DataFrames.jl|https://dataframes.juliadata.org/|DataFrames`,
);
group('markup', 'Markup and styling ecosystems', 'software');
tech(
  'markup',
  'language',
  'easy',
  `html|HTML|https://html.spec.whatwg.org/|HyperText Markup Language
css|CSS|https://www.w3.org/Style/CSS/|Cascading Style Sheets`,
);
tech(
  'markup',
  'language',
  'medium',
  `sass|Sass|https://sass-lang.com/|SCSS
less|Less|https://lesscss.org/
latex|LaTeX|https://www.latex-project.org/`,
);
group('css-frameworks', 'CSS frameworks', 'css');
tech(
  'css-frameworks',
  'framework',
  'easy',
  `bootstrap|Bootstrap|https://getbootstrap.com/
tailwind|Tailwind CSS|https://tailwindcss.com/|Tailwind`,
);
tech(
  'css-frameworks',
  'framework',
  'medium',
  `bulma|Bulma|https://bulma.io/
foundation|Foundation|https://get.foundation/`,
);
group('other', 'Other language ecosystems', 'software');
tech(
  'other',
  'language',
  'easy',
  `dart|Dart|https://dart.dev/
bash|Bash|https://www.gnu.org/software/bash/
powershell|PowerShell|https://learn.microsoft.com/en-us/powershell/`,
);
tech(
  'other',
  'language',
  'medium',
  `solidity|Solidity|https://soliditylang.org/
gdscript|GDScript|https://docs.godotengine.org/en/stable/tutorials/scripting/gdscript/`,
);
tech(
  'other',
  'language',
  'hard',
  `cobol|COBOL|https://gnucobol.sourceforge.io/
webassembly|WebAssembly|https://webassembly.org/|Wasm
scratch|Scratch|https://scratch.mit.edu/`,
);
group('dart-frameworks', 'Dart frameworks', 'dart');
tech('dart-frameworks', 'framework', 'easy', `flutter|Flutter|https://flutter.dev/`);
group('solidity-tools', 'Solidity development tools', 'solidity');
tech(
  'solidity-tools',
  'tool',
  'hard',
  `hardhat|Hardhat|https://hardhat.org/
foundry|Foundry|https://getfoundry.sh/`,
);
group('shared', 'Cross-language developer tools', 'software');
group('compilers', 'Compiler infrastructure', 'shared');
tech(
  'compilers',
  'compiler',
  'medium',
  `gcc|GCC|https://gcc.gnu.org/|GNU Compiler Collection
clang|Clang|https://clang.llvm.org/`,
);
tech('compilers', 'tool', 'medium', `llvm|LLVM|https://llvm.org/`);
group('build', 'Build and automation', 'shared');
tech(
  'build',
  'tool',
  'medium',
  `cmake|CMake|https://cmake.org/
make|GNU Make|https://www.gnu.org/software/make/|Make
gradle|Gradle|https://gradle.org/
bazel|Bazel|https://bazel.build/
ninja|Ninja|https://ninja-build.org/`,
);
tech(
  'build',
  'tool',
  'hard',
  `meson|Meson|https://mesonbuild.com/
just|Just|https://just.systems/`,
);
group('version-control', 'Version control', 'shared');
tech('version-control', 'tool', 'easy', `git|Git|https://git-scm.com/`);
tech(
  'version-control',
  'tool',
  'hard',
  `mercurial|Mercurial|https://www.mercurial-scm.org/|hg
subversion|Apache Subversion|https://subversion.apache.org/|SVN`,
);
group('editors', 'Editors and IDEs', 'shared');
tech(
  'editors',
  'tool',
  'easy',
  `vscode|Visual Studio Code|https://code.visualstudio.com/|VS Code|VSCode
vim|Vim|https://www.vim.org/
visual-studio|Visual Studio|https://visualstudio.microsoft.com/`,
);
tech(
  'editors',
  'tool',
  'medium',
  `neovim|Neovim|https://neovim.io/|nvim
emacs|GNU Emacs|https://www.gnu.org/software/emacs/|Emacs
intellij|IntelliJ IDEA|https://www.jetbrains.com/idea/|IntelliJ
pycharm|PyCharm|https://www.jetbrains.com/pycharm/
webstorm|WebStorm|https://www.jetbrains.com/webstorm/
eclipse|Eclipse IDE|https://eclipseide.org/|Eclipse
xcode|Xcode|https://developer.apple.com/xcode/`,
);
group('delivery', 'Containers and infrastructure', 'shared');
tech(
  'delivery',
  'tool',
  'easy',
  `docker|Docker|https://www.docker.com/
kubernetes|Kubernetes|https://kubernetes.io/|k8s`,
);
tech(
  'delivery',
  'tool',
  'medium',
  `podman|Podman|https://podman.io/
terraform|Terraform|https://developer.hashicorp.com/terraform
ansible|Ansible|https://docs.ansible.com/
helm|Helm|https://helm.sh/
vagrant|Vagrant|https://developer.hashicorp.com/vagrant`,
);
group('debug', 'Debugging and API tools', 'shared');
tech(
  'debug',
  'tool',
  'medium',
  `gdb|GDB|https://www.sourceware.org/gdb/|GNU Debugger
lldb|LLDB|https://lldb.llvm.org/
valgrind|Valgrind|https://valgrind.org/
postman|Postman|https://www.postman.com/
curl|curl|https://curl.se/`,
);

export const CONTENT_V1: readonly StackNode[] = Object.freeze(
  nodes.map((node) =>
    Object.freeze({
      ...node,
      aliases: Object.freeze([...node.aliases]),
    }),
  ),
);
