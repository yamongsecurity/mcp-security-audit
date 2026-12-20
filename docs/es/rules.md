# Reglas del escáner

[English](../rules.md) · [한국어](../ko/rules.md) · [日本語](../ja/rules.md) · [简体中文](../zh-CN/rules.md) · **Español**

[Guía en español](README.md) · [Riesgos combinados](#contexto-de-riesgo-combinado) · [Listas de herramientas MCP](#listas-de-herramientas-mcp) · [English reference](../rules.md)

Este catálogo resume las 38 reglas de la versión actual. Los ejemplos son sintéticos. Cada resultado indica el campo de configuración relacionado. Para validar un cambio, vuelva a ejecutar el escáner con las mismas opciones y compruebe la cobertura. Las reglas se basan en la configuración o en una lista MCP seleccionada explícitamente. El comportamiento del servidor en ejecución requiere una comprobación independiente.

## Cambios de configuración

Estas reglas requieren una línea base y complementan los hallazgos de configuración. Un ajuste arriesgado que no haya cambiado todavía puede seguir generando su hallazgo original.

| Regla | Qué detecta | Qué revisar |
|---|---|---|
| `NEW_SERVER` · WARN | Aparece un destino nuevo o una instancia adicional. | Revise el origen, el comando de inicio y los permisos antes de aprobarlo. |
| `PERMISSION_EXPANSION` · WARN | Un servidor obtiene más acceso al ampliar una ruta, quitar una restricción de solo lectura o añadir herramientas MCP disponibles (`MCP_TOOLS`), variables reenviadas o capacidades. Las líneas base v1 anteriores no registran las restricciones de solo lectura. Genere una nueva a partir de una configuración revisada. | Reduzca los permisos innecesarios y confirme el cambio concreto. |
| `AMBIGUOUS_SERVER` · WARN | No se puede asociar con seguridad una instancia actual y la anterior. | Compare las declaraciones manualmente. No confíe en el alias o el orden de la lista para identificar servidores. |

Los servidores eliminados se anotan como `SERVER_REMOVED`, pero esa categoría no es un hallazgo por sí sola. Una inspección incompleta no permite inferir eliminaciones. Las excepciones de política deben aprobar un único identificador de cambio y vencen en la fecha indicada. Consulte la [guía de línea base](../policy.md).

## Contexto de riesgo combinado

Cuando varios ajustes de una misma declaración de servidor forman una combinación relevante, el hallazgo existente puede incluir `riskContext`. Añade evidencia y una recomendación al hallazgo actual. No cambia el número de hallazgos, el ID de regla, la gravedad, la ubicación, el resultado de CI ni la identidad de línea base.

| Contexto | Evidencias consideradas juntas | Acción recomendada |
| --- | --- | --- |
| `BROAD_FILE_APPROVAL` | Una ruta amplia o sensible de un servidor MCP de archivos reconocido y la aprobación automática de herramientas que leen contenido o lo modifican. Se consideran las exclusiones del cliente y el modo de solo lectura declarado. | Restrinja la ruta y las aprobaciones. Consulte las [opciones oficiales de acceso del servidor de archivos](https://github.com/modelcontextprotocol/servers/blob/27190e142ff46b7795382ebdb54bff916d751726/src/filesystem/README.md). |
| `BROAD_DIRECTORY_APPROVAL` | No se aprueban automáticamente herramientas que leen contenido o permiten escrituras efectivas, pero sí las que enumeran directorios, muestran árboles, buscan archivos o consultan metadatos en una ruta amplia o sensible. También aplica si el servidor es de solo lectura. | Limite la ruta y la aprobación automática de herramientas para consultar directorios. |
| `UNPINNED_WRITE` | Un lanzamiento sin versión fijada junto con un directorio escribible del servidor de archivos, permisos de escritura de Deno o un montaje bind del host con escritura. Incluye montar el directorio actual del host (`.`) o su padre (`..`). | Fije la versión del paquete o el digest de la imagen y limite la escritura a una ruta dedicada. |
| `UNPINNED_PRIVILEGED` | La última opción válida `--privileged` activa el modo privilegiado en Docker o Podman con una imagen sin versión fijada. Se excluyen las imágenes fijadas con una etiqueta exacta o un digest. | Fije el digest de la imagen y quite `--privileged` si no es necesario. |
| `TLS_DISABLED_CREDENTIAL` | Un puente MCP tiene autenticación configurada para una conexión HTTPS y desactiva explícitamente la verificación TLS. Incluye la opción de omitirla de Python `mcp-proxy` o `NODE_TLS_REJECT_UNAUTHORIZED=0` para `mcp-remote` o Supergateway en Node. | Active la verificación del certificado y configure certificados de confianza. Consulte las opciones por puente en la [guía de credenciales](../scanning.md#bridge-credentials). |
| `CLEARTEXT_CREDENTIAL` | Una URL MCP HTTP o WS no local, o una URL remota de un puente reconocido, tiene autenticación configurada. Incluye secretos literales en URL, encabezados de autenticación y referencias a variables. | Use HTTPS o WSS y compruebe el destinatario. Consulte los requisitos de [transporte OAuth bearer](https://www.rfc-editor.org/rfc/rfc6750#section-5.2) y las opciones por puente en la [guía de credenciales](../scanning.md#bridge-credentials). |
| `NEW_TARGET_CREDENTIAL` | La línea base identifica un destino directo nuevo, un destino remoto de un puente reconocido o una instancia adicional con autenticación configurada. Incluye HTTPS. | Verifique el destino y a quién se dirige la credencial antes de aceptar el cambio de línea base. |

Cuando varios hallazgos tienen una causa común, las [prioridades de corrección](../reporting.md#shared-action-priorities) indican qué ajuste cambiar primero. Se da prioridad a las medidas que abordan directamente más hallazgos de nivel HIGH. Por ejemplo, usar HTTPS protege los datos en tránsito. También hay que quitar de la configuración el token escrito en la cabecera. JSON y SARIF distinguen los hallazgos que la medida aborda directamente (`addresses`) de los relacionados que pueden persistir (`related`). La gravedad y los códigos de salida se mantienen.

Compare las herramientas que el cliente permite con las que aprueba automáticamente para el mismo servidor. Pedir confirmación reduce las llamadas sin supervisión. El acceso de solo lectura aún puede exponer datos y el contenedor conserva sus privilegios sobre el sistema anfitrión aunque el cliente pida confirmación. Consulte [el efecto de cada ajuste y los riesgos restantes](../scanning.md#review-tool-and-host-access).

`NEW_SERVER` indica qué credenciales revisar en la declaración actual para el destino MCP directo o el servidor remoto del puente. Resuelva primero los problemas de transporte señalados y compruebe si el destino debe recibir las credenciales de las cabeceras o los tokens. Revise por separado el cliente OAuth, el punto de emisión de tokens y la clave de `mcpo` que protege las conexiones entrantes. Estos ajustes por sí solos no activan `NEW_TARGET_CREDENTIAL`. Consulte el [ejemplo de revisión de un destino nuevo](../policy.md#review-authentication-for-a-new-target).

Estos contextos describen declaraciones. Para los puentes, la autenticación solo se vincula a una URL remota reconocida y a los encabezados o ajustes de autenticación de ese puente. No se atribuyen a la conexión MCP un secreto de cliente OAuth, una clave para el listener, argumentos no relacionados ni la autenticación de otro servidor. El token dedicado de RAGFlow solo se considera una alternativa cuando faltan los encabezados. Para LibreChat se considera la clave API de administrador. El escáner no inicia servidores ni resuelve referencias secretas, y no demuestra que una credencial llegue a un destinatario concreto ni que exista acceso efectivo a archivos. No relaciona declaraciones por alias. Siguen vigentes las excepciones y reglas de gravedad existentes.

## Listas de herramientas MCP

Estas cuatro reglas WARN solo se ejecutan cuando selecciona explícitamente una lista guardada con `--tools-list`. Consulte los [límites de entrada, comparación y privacidad](../scanning.md#tool-list-snapshots).

| Regla | Qué detecta y qué revisar |
|---|---|
| `TOOL_INSTRUCTION` · WARN | Busca patrones seleccionados en inglés, coreano, japonés, chino simplificado y español en el título o la descripción de la herramienta, `annotations.title` y los títulos o descripciones anidados de esquemas de entrada y salida. Incluye solicitudes directas de revelar contraseñas, tokens de acceso o claves privadas. También recorre los valores de esquema de `dependencies` en draft-07. Excluye algunas menciones explicativas citadas y negaciones. Una instrucción directa cercana aún puede generar el aviso. Revise la definición original. El análisis por patrones no determina la intención. El informe omite el texto coincidente. |
| `TOOL_NAME_COLLISION` · WARN | Un nombre aparece exactamente más de una vez en una lista seleccionada o entre varias. Averigüe qué servidor invocará el cliente. Se distingue entre mayúsculas y minúsculas; la regla no determina el destino real de la llamada. |
| `TOOL_HEADER_EXPOSURE` · WARN | Un campo sensible de autenticación en la entrada declara `x-mcp-header`, que puede enviar su valor en una cabecera HTTP. Revise si es necesario. No se determina si había un valor ni si el cliente lo transmitió. |
| `TOOL_DEFINITION_CHANGE` · WARN | Se ha añadido o eliminado una herramienta, o ha cambiado la definición de una herramienta del mismo nombre. Compare listas completas del mismo servidor y alcance de autorización. Revise el cambio antes de aceptar la lista. El cambio no prueba intención maliciosa ni permisos efectivos. |

Al [revisar cambios en las entradas](../scanning.md#review-tool-input-changes), compruebe primero los posibles campos de credenciales, los cambios en la lista `required` y las cabeceras HTTP añadidas, modificadas o eliminadas. Editar la descripción o cambiar solo las mayúsculas de una cabecera no crea una nueva asignación. Eliminarla no descarta otros envíos. El informe omite los nombres de herramientas, entradas y cabeceras.

## Cadena de suministro

Para los [alias de npm y las URL de Git](../supply-chain.md#npm-aliases-and-git-sources), el escáner contrasta los avisos con el paquete al que apunta el alias. Un identificador de commit de 40 dígitos hexadecimales fija la revisión en las URL admitidas. La URL por sí sola no permite comprobar avisos del registro. `uvx --version` muestra la versión del lanzador. Para indicar la versión de la herramienta, use `uvx tool@1.2.3`.

| Regla | Qué detecta | Qué revisar |
|---|---|---|
| `PACKAGE_ADVISORY` · HIGH o WARN | Con `--supply-chain`, una versión exacta coincide con un aviso incluido. Por ejemplo, `mcp-remote@0.1.15` coincide con [GHSA-6xpm-ggf7-wc3p](https://github.com/advisories/GHSA-6xpm-ggf7-wc3p). Coincidencias de gravedad alta o crítica en la declaración generan HIGH. Las moderadas o solo presentes en el lockfile generan WARN. | Revise el aviso original, actualice la declaración y el lockfile pertinente, y vuelva a ejecutar la comprobación. Solo se evalúan los rangos seleccionados y versiones numéricas exactas. |

Si el paquete npm y la versión exacta solicitada coinciden con el archivo de bloqueo, el escáner [sigue las dependencias](../supply-chain.md#trace-an-npm-dependency). Una dependencia transitiva afectada genera WARN. Los índices de `dependencyPath` empiezan en 1 en cada paquete padre. Revise los requisitos de versión del padre y consulte `dependencyReview` para conocer el alcance del análisis.

El conjunto de avisos está incluido en el archivo ejecutable y tiene una fecha de revisión y vencimiento. No se actualiza automáticamente. No verifica el contenido instalado ni cubre todos los avisos. Consulte la [documentación de cadena de suministro](../supply-chain.md).

## Credenciales

Si [`OPENAPI_MCP_HEADERS` del servidor local de Notion](../scanning.md#notion-headers-in-environment-values) contiene credenciales en texto plano, se genera `REMOTE_SECRET` (HIGH). Las cabeceras ordinarias y las referencias completas a variables no generan esta alerta. Si el JSON o el formato de las cabeceras no es válido, el escáner conserva las alertas detectadas e indica `PARTIAL` con código de salida 2. `env.NOTION_TOKEN` mantiene el nivel INFO.

| Regla | Qué detecta | Mitigación |
|---|---|---|
| `DB_PASSWORD` · HIGH | Una URI de base de datos o de agente de mensajes contiene una contraseña literal en los argumentos de inicio o en el entorno del servidor. Se inspecciona sin depender del nombre de la variable. | Use un proveedor de credenciales y una URI sin contraseña, como `postgres://user@db.invalid/app`. La misma variable no se cuenta también como `ENV_CREDENTIALS`. |
| `ARG_SECRET` · HIGH | Un argumento como `--token demo`, un encabezado literal, una asignación, `--oauth2Bearer` o `--oauthClientSecret` de Supergateway, `-k` y las cabeceras JSON de `--header` para una conexión remota de mcpo, `--header NAME:VALUE` y `client_secret` dentro de `--static-oauth-client-info` de mcp-remote o `--header NAME=VALUE` de mcp-proxy-for-aws y mcp-proxy-for-aws-cli pueden exponer credenciales en la lista de procesos. También se detectan `--headers NAME VALUE` y `-H NAME VALUE` de mcp-proxy. Las referencias completas en encabezados y JSON incrustado no se consideran valores literales. | Saque la autenticación de los argumentos. Las opciones que reciben directamente un secreto siguen generando HIGH con una referencia, porque el cliente puede expandirla al iniciar. Use referencias completas en encabezados y JSON incrustado solo cuando el cliente las admita. |
| `REMOTE_SECRET` · HIGH | Una URL con `access_token`, un encabezado `Authorization` literal, una `apiKey` de Continue, [un token o una variable de cabecera de RAGFlow](../scanning.md#ragflow-and-weknora), `oauth.client_secret` de Codex, `oauth.clientSecret` de Gemini CLI y Qwen Code, `oauth.clientSecret` o `oauth.client_secret` de una configuración remota de OpenCode, o `oauth.client_secret`, `oauth_headers` y `apiKey.key` de administrador de LibreChat contienen credenciales literales. | Elimine el valor literal y use una referencia admitida por el cliente. En OpenCode, las referencias completas `{env:NAME}` y `{file:PATH}` en encabezados y campos OAuth se reconocen sin leer los valores. En los encabezados normales de LibreChat se reconocen variables como `{{TOKEN}}` declaradas en `customUserVars` y [referencias a tokens de OpenID y Microsoft Graph](../scanning.md#librechat-token-references). Compruebe que el servidor que recibe el token sea de confianza. Las referencias desconocidas no se consideran seguras. El escáner no resuelve los valores. |
| `ENV_CREDENTIALS` · INFO | Una variable como `API_KEY=demo` podría contener un valor secreto. | Use referencias de variables admitidas o un proveedor de credenciales. Compruebe `literalCount`. El escáner no recupera el valor referido. |

Los patrones de credenciales son heurísticos. Un resultado no demuestra que el valor sea válido. Los informes pueden incluir nombres de variables de entorno. Revise los informes antes de compartirlos.

## Acceso y aprobaciones

El [análisis de directorios personales](../scanning.md#home-directories-in-local-and-ci-scans) depende de la cuenta que ejecuta el escáner. El directorio personal de esa cuenta, `~` y `$HOME` generan HIGH. Con otra cuenta, rutas como `/home/alex`, `/Users/alex` o `C:\Users\alex` generan WARN porque podrían abarcar todo el directorio personal. Los subdirectorios normales de un proyecto quedan fuera de este aviso. Las rutas sensibles como `.ssh` mantienen HIGH.

| Regla | Gravedad y ejemplo | Mitigación |
|---|---|---|
| `FILESYSTEM_SCOPE` | HIGH cuando una ruta concede acceso a `/`, a una unidad completa, al directorio personal, a `~/.ssh` o a ubicaciones de Git como `~/.git-credentials` y `~/.config/git`. También detecta [referencias XDG admitidas](../scanning.md#xdg-git-credential-paths) que terminan en `/git` o `/git/credentials`. | Limite el acceso a un directorio de trabajo específico. Se evalúa el texto de la ruta, sin resolver enlaces ni permisos del sistema. |
| `GIT_SCOPE` | HIGH si `mcp-server-git` no declara una restricción de repositorio. | Indique `--repository ./checkout` o `-r ./checkout`. Esto no verifica el contenido real del repositorio. |
| `MEMORY_PATH` | HIGH si `@modelcontextprotocol/server-memory` no tiene `MEMORY_FILE_PATH` no vacío. | Configure una ruta absoluta privada que usted administre y revise sus permisos por separado. Las rutas relativas se resuelven desde el directorio del servidor. El escáner no abre el archivo ni comprueba si la ruta existe o tiene permisos privados. |
| `AUTO_APPROVE` | Se comprueban los campos de `autoApprove` y `alwaysAllow` reconocidos para cada cliente, `trust: true` de Gemini CLI y Qwen Code, y `approve` de Codex. HIGH para aprobación general o herramientas como `writeFile`. WARN si solo se aprueban herramientas ordinarias. Se aplican las listas de inclusión y exclusión; Roo Code excluye de la aprobación los nombres de `disabledTools`. La carpeta de confianza y la aprobación global de Roo no se verifican en ejecución. Revise la [precedencia por cliente](../scanning.md#tool-approval-settings). |
| `UNSAFE_CAPABILITY` | HIGH para `deno run -A`, `--allow-all`, `--no-sandbox` o `--dangerously-skip-permissions`. WARN para permisos amplios como `--allow-write`. | Mantenga el aislamiento y conceda únicamente los permisos necesarios. El significado de opciones depende del ejecutable. |

## Inicio y ejecución

| Regla | Gravedad y ejemplo | Mitigación |
|---|---|---|
| `TEMP_EXECUTABLE` | HIGH si el punto de entrada ejecutable está en un directorio temporal o Descargas, por ejemplo `node /tmp/server.js`. | Coloque el código revisado en un directorio protegido. Los argumentos de datos, como `--log-file /tmp/app.log`, no son el punto de entrada. |
| `INLINE_CODE` | WARN para programas integrados como `node -e` o `python -c`. | Mueva el código revisado a un archivo versionado y ejecute ese archivo. El escáner no evalúa el código. |
| `SHELL_WRAPPER` | WARN para envoltorios como `sh -c`, `powershell -Command` o `npm exec --call`. | Configure directamente el ejecutable y sus argumentos. La regla de mayor prioridad `REMOTE_CODE_PIPE` puede sustituir este aviso. |
| `REMOTE_CODE_PIPE` | HIGH para comandos de shell que canalizan una descarga de una utilidad reconocida hacia un intérprete. | Elimine la descarga del inicio y use un punto de entrada local verificado. La regla reconoce patrones, no verifica lo descargado. Incluye Python cuando ejecuta la entrada estándar de la tubería como programa. Si recibe datos para un archivo, módulo o `-c`, se mantiene el aviso de shell. |
| `ENV_WRAPPER` | WARN cuando `env -S` divide una cadena antes de identificar el ejecutable. | Separe el comando y los argumentos en la configuración. Algunos envoltorios ambiguos impiden identificar el paquete. |
| `UNPINNED` | WARN si se selecciona una versión flotante, como `npx demo@latest`, una herramienta `uvx` sin versión o una imagen sin etiqueta. | Fije una versión exacta o un digest de imagen. Las etiquetas de imagen pueden cambiar aunque no sean `latest`. No se inspecciona código instalado. |

En Deno, `-W` es un alias de `--allow-write`. La escritura sin restricciones genera WARN. Limitarla a una ruta evita esa advertencia. El código en línea de Bun con `-e`, `--eval`, `-p` o `--print` genera WARN. Un archivo de entrada Bun en una carpeta temporal o Descargas genera HIGH. Los argumentos después del punto de entrada son argumentos de la aplicación. El escáner no deduce qué ejecuta un script de `package.json`.

## Conexiones y contenedores

| Regla | Gravedad y ejemplo | Mitigación |
|---|---|---|
| `INSECURE_REMOTE_URL` | HIGH si MCP usa HTTP o WS fuera del bucle local, o una URL de autorización o token OAuth de Gemini CLI, Qwen Code o LibreChat usa HTTP fuera del bucle local. | Use HTTPS para las URL de autorización y token, y HTTPS o WSS para MCP. Una credencial literal en una URL también activa `REMOTE_SECRET`. La URL de retorno del inicio de sesión no es un endpoint OAuth. |
| `TLS_DISABLED` | HIGH para opciones reconocidas de Node, Python, Git, mcp-proxy (`--no-verify-ssl` o `--verify-ssl false`), Playwright MCP (`--ignore-https-errors`) y variables TLS declaradas explícitamente en Docker o Podman. | Retire la opción y configure certificados de confianza. La negociación TLS no se observa. |
| `PROXY_REVIEW` | WARN por falta de proxy o de activación, o por exclusión global. [`--require-proxy`](../scanning.md#proxy-checks) comprueba si faltan variables de proxy en herramientas Node seleccionadas y lanzamientos Node personalizados. La ejecución directa de scripts de Python también genera un aviso con `NO_PROXY=*`. | En Node, los argumentos de Node prevalecen sobre `NODE_OPTIONS`, que prevalece sobre `NODE_USE_ENV_PROXY=1`; por ello, `--no-use-env-proxy` puede desactivar el proxy de entorno. Un elemento `*` independiente evita todos los destinos y `no_proxy` en minúsculas tiene prioridad. `--enable-proxy` solo se reconoce para mcp-remote. La configuración no demuestra la ruta real. |
| `WILDCARD_BIND` | WARN cuando un modo de escucha reconocido declara `0.0.0.0` o `::`. | Use `127.0.0.1` o `::1` para conexiones locales. Una línea base antigua puede informar una ampliación en la primera comparación. La regla no determina si el puerto es accesible desde otras máquinas ni verifica la autenticación. |
| `DOCKER_PRIVILEGED` | HIGH para `--privileged`, acceso al PID del host, capacidades `ALL` o `SYS_ADMIN`, montajes sensibles o un socket de API de Podman como `/run/podman/podman.sock`. Si el [último valor válido de `--privileged`](../scanning.md#runtime-and-container-option-boundaries) antes de la imagen activa el modo privilegiado, se emite una sola alerta por esa opción. También se detectan montajes de solo lectura de archivos de credenciales Git, su directorio contenedor o una ruta XDG admitida. Un origen de montaje que podría abarcar todo el directorio personal del host genera WARN incluso si es de solo lectura. | Elimine privilegios y monte solo el directorio necesario. No exponga el socket de API del motor al servidor MCP. |
| `DOCKER_HOST_NET` | WARN para `--network=host` o `--net host`. | Use una red aislada si es compatible. Solo se revisan opciones de inicio del contenedor. |
| `DOCKER_SECURITY_PROFILE` | HIGH para `--security-opt seccomp=unconfined`, `apparmor=unconfined` o `label=disable`. | Mantenga activas las protecciones del contenedor. Revise un perfil limitado si la aplicación necesita una excepción. No se inspecciona la configuración del host. |
| `DOCKER_DEVICE` | WARN cuando `--device` solicita acceso a un dispositivo del host. | Elimine el mapeo si no es necesario. De lo contrario, limite el dispositivo y el modo de acceso. No se inspeccionan dispositivos ni permisos efectivos. |
| `DOCKER_HOST_IPC` | WARN para `--ipc=host`, que comparte el espacio IPC del host. | Use el espacio IPC privado predeterminado salvo que necesite compartirlo. |
| `DOCKER_CAPABILITY` | WARN si `--cap-add` añade `NET_ADMIN`, `SYS_PTRACE`, `SYS_MODULE`, `SYS_RAWIO` o `DAC_READ_SEARCH`. `ALL` y `SYS_ADMIN` existentes siguen siendo HIGH. | Retire capacidades innecesarias y conceda solo las requeridas. |
| `DOCKER_ENV_PASSTHROUGH` | INFO para un `--env-file` declarado y WARN para `--env-host` o `--env '*'` de Podman, que reenvían el entorno del host. | Revise el archivo por separado y pase solo las variables necesarias. Esta regla no abre el archivo ni consulta los valores de las variables del host. `--env KEY=value` individual no activa esta regla. |

Las reglas de contenedor reconocen opciones de `docker run` y `podman run` antes de la imagen. Los valores de estas opciones no se interpretan como opciones del servidor. Los argumentos posteriores a la imagen corresponden al servidor.

La advertencia de bind solo se aplica a hosts comodín explícitos en los modos de escucha reconocidos. No se infiere el host predeterminado ni se inspeccionan archivos de configuración, cortafuegos, proxies o autenticación.

La [línea base](../policy.md#how-changes-are-matched) compara la ruta del dispositivo Unix en el host y los permisos solicitados (`rwm` por defecto). Otros identificadores de dispositivo y las referencias a archivos de entorno se comparan tal como se declaran. Los permisos se guardan como hashes con sal. La comparación considera equivalentes las opciones de Podman `--env-host` y `--env '*'`. Las líneas base v1 anteriores pueden dar avisos de ampliación de permisos sin cambios de configuración. Revise la configuración antes de actualizarlas.

El análisis de Docker y Podman reconoce `run`, `container run`, opciones globales de conexión admitidas y algunas opciones de ejecución, como `--cpuset-cpus` y `--health-cmd`, antes de la imagen. La comparación de bases conserva el modo explícito de solo lectura o escritura de los montajes bind. Las rutas sensibles del host siguen siendo HIGH aunque el montaje sea de solo lectura. Hacer de solo lectura el sistema de archivos raíz del contenedor no cambia el modo de un bind del host. Consulte los [límites de opciones de ejecución y contenedor](../scanning.md#runtime-and-container-option-boundaries).

## Paquetes y mantenimiento

| Regla | Gravedad y ejemplo | Mitigación |
|---|---|---|
| `RETIRED` | HIGH para un paquete en la lista local de retirados, como `@modelcontextprotocol/server-postgres`. | Revise una alternativa con mantenimiento activo y elimine la declaración antigua. Fijar la misma versión no elimina el aviso. |
| `UNMAINTAINED` | WARN para el lanzador local `@notionhq/notion-mcp-server`. | Evalúe una integración compatible y mantenida. Una URL HTTPS sin el lanzador local no activa esta regla. |
| `BROWSER_SCOPE` | WARN para `@playwright/mcp`, que expone funcionalidad de navegador. | Use un `--user-data-dir` dedicado y revise el perfil y las herramientas. Una sesión `--isolated` aún puede cargar cookies y almacenamiento local con `--storage-state`, por lo que el aviso se mantiene. Quite `--no-sandbox` para eliminar el hallazgo de capacidades inseguras. |
| `RUNTIME_INSTALL` | WARN cuando `mcp-server-fetch` no incluye `--no-readability-js`. El procesamiento HTML puede instalar dependencias al primer uso. | Añada la opción si es compatible con el uso previsto. La regla no comprueba si la instalación ocurrió. |

Las listas locales de paquetes y avisos representan una selección revisada. La ausencia de un hallazgo no garantiza que un paquete siga mantenido o libre de vulnerabilidades.

El escáner distingue los valores de [opciones de inicio](../supply-chain.md#two-sources-of-evidence) como `--workspace` de `npx`, `npm exec` y `npm x`, o `--index` de `uvx` y `uv tool run`, del nombre del paquete. Para el inventario y las reglas, normaliza las mayúsculas y los separadores (`-`, `_`, `.`) en los nombres de PyPI. Por ejemplo, `RETIRED` se aplica a `mcp-server-sqlite` en PyPI y no al paquete homónimo de npm.
