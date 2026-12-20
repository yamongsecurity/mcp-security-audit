# MCP Security Audit

[English](../../README.md) · [한국어](../ko/README.md) · [日本語](../ja/README.md) · [简体中文](../zh-CN/README.md) · **Español**

**Revise qué pueden ejecutar sus clientes MCP y qué permisos merecen una inspección más detenida.**

MCP Security Audit es un escáner de seguridad para desarrolladores. Revisa archivos de configuración locales antes de iniciar servidores del Model Context Protocol (MCP). Busca credenciales expuestas, accesos demasiado amplios, opciones de inicio arriesgadas y algunos paquetes vulnerables.

## Privacidad y límites

El escáner funciona sin conexión. Lee los archivos seleccionados, no los modifica, no ejecuta los comandos configurados y no inicia ni contacta servidores MCP. No necesita cuenta, clave API ni instalar paquetes para ejecutarse.

Los informes ocultan valores secretos y omiten por defecto alias de servidores, URL y rutas privadas. Los nombres de variables de entorno pueden aparecer. Revise los resultados antes de compartirlos. SARIF con rutas del repositorio y las opciones de GitHub pueden mostrar nombres de archivos y líneas.

El análisis es estático. Describe lo que indican los ajustes, pero no demuestra qué archivos abre un proceso, a qué destinos se conecta ni qué código contiene una dependencia instalada.

También puede revisar sin conexión una respuesta `tools/list` guardada para inspeccionar las descripciones y los esquemas de las herramientas. Consulte los [límites de entrada y comparación](../scanning.md#tool-list-snapshots).

## Inicio rápido

El escáner funciona en Linux, macOS y Windows. Node.js 18 es la versión mínima. Para una instalación nueva, se recomienda una versión LTS con soporte vigente. El archivo independiente no requiere instalar paquetes, crear una cuenta ni usar una clave API. El paquete no se publica en npm.

La **[versión candidata v1.0.0-rc.1](https://github.com/yamongsecurity/mcp-security-audit/releases/tag/v1.0.0-rc.1)** es preliminar. Incluye 11 perfiles de cliente y 28 reglas. No incluye `--list-clients`, `--client` ni `--tools-list`, disponibles en el código actual. Descargue `check-mcp-posture.mjs` y `LICENSE`, [verifique su integridad](../reporting.md#verify-a-github-release) y ejecute `node check-mcp-posture.mjs --help`. Para usar las funciones actuales, ejecute los ejemplos siguientes desde una copia del repositorio.

Consulte la [guía de instalación y actualización](../reporting.md#install-and-upgrade) para instalar el archivo independiente o actualizar un paquete local.

Clone el repositorio y ejecute el ejemplo desde su directorio raíz.

```sh
git clone https://github.com/yamongsecurity/mcp-security-audit.git
cd mcp-security-audit
node scanner/check-mcp-posture.mjs --path tests/fixtures/risky.json --inventory
```

Este ejemplo sintético termina con el código `1` porque contiene hallazgos HIGH. `DB_PASSWORD` señala `mcpServers[1].args[2]`, el tercer argumento del primer servidor. El valor se muestra como `<redacted>`. Retire la contraseña de los argumentos y use un mecanismo de credenciales compatible con el cliente.

Para revisar sus ajustes descubiertos automáticamente, ejecute el archivo desde el proyecto o directorio que desee inspeccionar.

```sh
node scanner/check-mcp-posture.mjs --inventory
```

También puede copiar [el archivo independiente](../../scanner/check-mcp-posture.mjs) de un commit de confianza y ajustar la ruta del comando. No hace falta instalar paquetes. Consulte la [guía de verificación y compatibilidad](../reporting.md#package-verification) para comprobar una compilación de CI.

## Qué archivos inspecciona

El código actual ofrece [111 perfiles de cliente](../clients.md#what-to-prepare). El análisis predeterminado cubre 95 sin preparación adicional si existen los archivos esperados. De ellos, 89 usan rutas conocidas y 6 comparten archivos de proyecto. Cada archivo compartido se lee una sola vez. Su presencia no identifica qué aplicación lo usa.

Los 90 perfiles de `auto` incluyen [llama.cpp](../scanning.md#llamacpp-deployments-and-web-ui). El escáner detecta la ruta si recibe `LLAMA_ARG_MCP_SERVERS_CONFIG` o `LLAMA_ARG_UI_CONFIG_FILE` en su entorno. Si hace falta, seleccione el archivo con `--client llama-cpp --path FILE`. El catálogo se añadió después de v1.0.0-rc.1.

El análisis predeterminado busca [archivos `mcp.json` de los perfiles de VS Code e Insiders y configuraciones de Continue](../scanning.md#vs-code-and-continue). Continue usa `CONTINUE_GLOBAL_DIR` o `~/.continue` para los ajustes del usuario. Con `--workspace` también se revisa `.continue/mcpServers/` en el proyecto. Para [Chat UI y Sim](../scanning.md#chat-ui-and-sim), seleccione un archivo JSON con la configuración de MCP.

Guarde la [configuración exportada](../clients.md#prepared-exports) en `~/.mcp-security-audit/clients/<id>.json` o en `./.mcp-security-audit/clients/` para el proyecto. El escáner la detectará en el próximo análisis. Actualice la copia cuando cambie la configuración de la aplicación.

Ejecute `--client-info cherry-studio` sin otras opciones para ver en inglés el formato de entrada, la preparación, un ejemplo y los límites del análisis. El comando no lee archivos de configuración ni valores de variables de entorno.

Entre los 15 perfiles de `export`, mcpo y [Browser Use WebUI](../scanning.md#browser-use-webui-and-mcpo) usan archivos existentes. Para los otros 13, seleccione o prepare una configuración MCP en JSON o una exportación. Para Cherry Studio, DeepChat y ChatWise solo se examinan los ajustes de MCP del JSON seleccionado. Las bases de datos de aplicaciones y el almacenamiento del navegador quedan fuera del análisis. El escáner no solicita credenciales de cuenta. Consulte el [catálogo de clientes](../clients.md#prepared-exports).

Consulte los identificadores con `--list-clients`. Para seleccionar un perfil, indique un solo archivo, por ejemplo `--client opencode --path ./opencode.jsonc --inventory`. Los archivos exportados pueden incluir credenciales. Manténgalos en privado. Se admite un solo documento YAML de hasta 512 KiB sin anclas, alias ni etiquetas.

Los archivos admitidos incluyen JSON, JSONC, TOML y YAML. También puede indicar uno o más archivos o espacios de trabajo.

```sh
node scanner/check-mcp-posture.mjs --path ./mcp.json --path ./codex.toml
node scanner/check-mcp-posture.mjs --workspace .
```

`--path` y `--workspace` reemplazan el descubrimiento automático. En un espacio de trabajo, la búsqueda se limita a ubicaciones conocidas, cinco niveles de profundidad y 2.000 directorios por raíz. Para otros archivos use `--path`. No se inspeccionan los paquetes instalados ni los servidores en ejecución.

`--inventory` enumera todos los servidores reconocidos, incluidos los que no tienen hallazgos. También se revisan los servidores desactivados.

## Interpretar los resultados

El texto muestra la regla, la gravedad y el campo de configuración relacionado. La posición del servidor empieza en 1 y los índices de argumentos empiezan en 0. La guía de [reglas y remediación](rules.md) incluye ejemplos sintéticos y limitaciones.

| Gravedad | Significado |
|---|---|
| `HIGH` | Riesgo importante que debe revisarse antes de ejecutar el servidor. |
| `WARN` | Compruebe si la configuración y el acceso son necesarios. |
| `INFO` | Información para una revisión adicional. |

En scripts y CI, compruebe también el código de salida.

| Código | Significado |
|---|---|
| `0` | No hay hallazgos HIGH ni errores de entrada. Revise la cobertura y los avisos WARN e INFO. |
| `1` | Hay uno o más hallazgos HIGH. |
| `2` | Error de uso o de entrada. Corrija la invocación o el archivo. |

El código `0` por sí solo no garantiza una inspección completa. En JSON, compruebe `coverage.status`, los archivos y el número esperado de servidores. Una exploración vacía o incompleta puede terminar con código 0. Los estados incluyen `COMPLETE`, `NO_INPUTS`, `NO_SERVERS`, `UNSUPPORTED`, `PARTIAL` y `ERROR`.

## Revisar cambios de configuración

Use `--emit-baseline` con un archivo o espacio de trabajo de confianza. Siga las [instrucciones para guardar la línea base](../policy.md#create-and-compare-a-baseline) sin perder la anterior si se produce un error. Incluso con hallazgos HIGH se genera una línea base. Revísela antes de aceptarla.

Una vez guardada, compare los cambios en la configuración.

```sh
node scanner/check-mcp-posture.mjs --path .mcp.json --baseline .mcp-baseline.json --json
```

La comparación identifica servidores nuevos, ampliaciones de permisos y casos ambiguos. No infiere eliminaciones cuando la inspección está incompleta. Por defecto estos cambios generan WARN. Con `--policy .mcp-policy.json` puede elevar la gravedad a HIGH. Solo se admiten excepciones temporales para un servidor nuevo o una ampliación de permisos, vinculadas a un único cambio.

La línea base incluye una sal aleatoria y hashes de valores seleccionados. Aunque no contiene los valores originales, alguien que obtenga el archivo puede probar valores predecibles sin conexión. Manténgala privada y evite que una solicitud de cambios no confiable sustituya la línea base o la política de CI. Consulte la [guía de políticas](../policy.md).

Al actualizar una línea base antigua, conserve el escáner, la línea base y la política anteriores. Genere una nueva a partir de una configuración anterior de confianza, usando el mismo modo de análisis y perfil de cliente. Revise las diferencias y vuelva a aprobar las excepciones necesarias. Si no puede recuperar la configuración anterior, no apruebe directamente la configuración actual como nueva línea base. Consulte la [guía para actualizar líneas base](../policy.md#upgrade-a-baseline).

## Revisar paquetes

Active la comprobación opcional de la cadena de suministro con `--supply-chain`.

```sh
node scanner/check-mcp-posture.mjs --path .mcp.json --supply-chain --json
node scanner/check-mcp-posture.mjs --path .mcp.json --supply-chain --lockfile package-lock.json
```

Compara versiones exactas reconocidas de paquetes npm y PyPI con un conjunto seleccionado de avisos incluido en el escáner. Un archivo `package-lock.json` de npm de formato v2 o v3 permite contrastar las entradas de primer nivel y [rastrear dependencias](../supply-chain.md#trace-an-npm-dependency) desde una solicitud exacta coincidente. Los avisos sobre dependencias transitivas generan WARN. No se descarga ni se verifica el contenido instalado. La cobertura de paquetes, avisos y rangos es limitada. La fecha y el estado del conjunto de avisos aparecen en el resultado. Revise la [guía de cadena de suministro](../supply-chain.md).

## Informes y CI

El formato de texto es el predeterminado. Para automatización use JSON v1 o SARIF 2.1.0.

```sh
node scanner/check-mcp-posture.mjs --path .mcp.json --json > report.json
node scanner/check-mcp-posture.mjs --path .mcp.json --sarif > report.sarif
```

La [acción de GitHub](../reporting.md#github-actions) puede mostrar hasta diez anotaciones con `annotations: 'true'` o enviar SARIF a GitHub Code Scanning con `upload-sarif: 'true'`. Ambas opciones se desactivan de forma predeterminada. La carga requiere el permiso `security-events: write` y envía el informe a GitHub. La acción exige cobertura completa y un código de salida cero. Si se activa la comprobación de paquetes, los avisos deben estar vigentes. Para solicitudes de cambios no confiables, use permisos de solo lectura y datos de línea base de confianza.

Los formatos JSON y las líneas base tienen esquemas versionados. Mantenga compatibilidad comprobando la versión y evitando depender del texto legible o de los detalles internos de las reglas.

## Contribuir y aprender

El [benchmark público v3](https://github.com/yamongsecurity/mcp-security-audit/tree/main/benchmark/v3) comprueba a qué configuración corresponde cada alerta, qué conviene cambiar primero y qué riesgos persisten. Los 100 casos sintéticos coincidieron con lo previsto. Siete evalúan el orden de varias medidas. Para reproducir los resultados, ejecuta `npm run benchmark -- --v3 --check` desde la raíz del repositorio.

El [catálogo de reglas](rules.md) explica cada alerta. El [benchmark público v2](https://github.com/yamongsecurity/mcp-security-audit/tree/main/benchmark/v2) evalúa 38 reglas y cuatro explicaciones de riesgos combinados. Coincidieron 158 de los 164 casos sintéticos. Las seis diferencias corresponden a cinco errores de etiquetado y una diferencia de alcance en la comprobación del proxy. En la [evaluación adicional](https://github.com/yamongsecurity/mcp-security-audit/tree/main/benchmark/supplement) coincidieron los 63 casos. Los resultados no permiten estimar la detección en producción. Ejecute `npm run benchmark -- --v2 --check` y `npm run benchmark -- --supplement --check` por separado desde el repositorio.

El [estudio de red](https://github.com/yamongsecurity/mcp-security-audit/tree/main/audit) observa el comportamiento de versiones concretas dentro de contenedores. La reproducción del estudio ejecuta paquetes de terceros y puede conectarse a servicios públicos. Es opcional.

Para contribuir, consulte la [guía para colaboradores](https://github.com/yamongsecurity/mcp-security-audit/blob/main/CONTRIBUTING.md). Envíe errores con ejemplos sintéticos. Informe vulnerabilidades en privado según [SECURITY.md](../../SECURITY.md). Los identificadores de reglas, mensajes de CLI y contratos técnicos están en inglés.

## Documentación técnica

- [Reglas del escáner](rules.md)
- [Línea base y políticas](../policy.md)
- [Cadena de suministro sin conexión](../supply-chain.md)
- [Informes y GitHub Actions](../reporting.md)
- [Formato de escaneo y reglas de entrada](../scanning.md)
- [Política de seguridad](../../SECURITY.md)
