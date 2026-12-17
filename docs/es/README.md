# MCP Security Audit

**Revise qué pueden ejecutar sus clientes MCP y qué permisos merecen una inspección más detenida.**

[English](../../README.md) · [한국어](../ko/README.md) · [日本語](../ja/README.md) · [简体中文](../zh-CN/README.md) · **Español**

MCP Security Audit es un escáner de seguridad para desarrolladores. Revisa archivos de configuración locales antes de iniciar servidores del Model Context Protocol (MCP). Busca credenciales expuestas, accesos demasiado amplios, opciones de inicio arriesgadas y algunos paquetes vulnerables.

## Privacidad y límites

El escáner funciona sin conexión. Lee los archivos seleccionados, no los modifica, no ejecuta los comandos configurados y no inicia ni contacta servidores MCP. No necesita cuenta, clave API ni instalar paquetes para ejecutarse.

Los informes ocultan valores secretos y omiten por defecto alias de servidores, URL y rutas privadas. Los nombres de variables de entorno pueden aparecer. Revise los resultados antes de compartirlos. SARIF con rutas del repositorio y las opciones de GitHub pueden mostrar nombres de archivos y líneas.

El análisis es estático. Describe lo que indican los ajustes, pero no demuestra qué archivos abre un proceso, a qué destinos se conecta ni qué código contiene una dependencia instalada.

## Inicio rápido

Requisitos: Node.js 18 o posterior. El archivo independiente funciona en Linux, macOS y Windows.

Desde la raíz de una copia del repositorio:

```sh
node scanner/check-mcp-posture.mjs --path tests/fixtures/risky.json --inventory
```

Este ejemplo sintético termina con el código `1` porque contiene hallazgos HIGH. `DB_PASSWORD` señala `mcpServers[1].args[2]`, el tercer argumento del primer servidor. El valor se muestra como `<redacted>`. Retire la contraseña de los argumentos y use un mecanismo de credenciales compatible con el cliente.

Para revisar sus ajustes descubiertos automáticamente, ejecute el archivo desde el proyecto o directorio que desee inspeccionar:

```sh
node scanner/check-mcp-posture.mjs --inventory
```

También puede descargar `scanner/check-mcp-posture.mjs` de una revisión que haya revisado y ejecutarlo con Node.js 18 o posterior. No requiere una instalación de npm. Para una copia del paquete npm y la verificación del artefacto, consulte la [guía de instalación y compatibilidad](../reporting.md).

## Qué archivos inspecciona

Sin opciones de entrada explícitas, busca ajustes conocidos de 11 clientes:

Claude Desktop, Claude Code, Cursor, VS Code, Windsurf, Cline, Roo Code, Zed, Continue, Gemini CLI y Codex.

Los archivos admitidos incluyen JSON, JSONC y TOML de Codex. También puede indicar uno o más archivos o espacios de trabajo:

```sh
node scanner/check-mcp-posture.mjs --path ./mcp.json --path ./codex.toml
node scanner/check-mcp-posture.mjs --workspace .
```

`--path` y `--workspace` reemplazan el descubrimiento automático. En un espacio de trabajo, la búsqueda se limita a ubicaciones conocidas, cinco niveles de profundidad y 2.000 directorios por raíz. Para otros archivos use `--path`. No se inspeccionan los paquetes instalados ni los servidores en ejecución.

`--inventory` enumera todos los servidores reconocidos, incluidos los que no tienen hallazgos. Desactivado no significa ignorado: también se revisan los servidores desactivados.

## Interpretar los resultados

El texto muestra la regla, la gravedad y el campo de configuración relacionado. La posición del servidor empieza en 1 y los índices de argumentos empiezan en 0. La guía de [reglas y remediación](rules.md) incluye ejemplos sintéticos y limitaciones.

| Gravedad | Significado |
|---|---|
| `HIGH` | Riesgo importante que debe revisarse antes de ejecutar el servidor. |
| `WARN` | Compruebe si la configuración y el acceso son necesarios. |
| `INFO` | Información para una revisión adicional. |

Los códigos de salida son útiles en scripts y CI:

| Código | Significado |
|---|---|
| `0` | No hay hallazgos HIGH ni errores de entrada. Revise cobertura y avisos WARN/INFO. |
| `1` | Hay uno o más hallazgos HIGH. |
| `2` | Error de uso o de entrada. Corrija la invocación o el archivo. |

El código `0` por sí solo no garantiza una inspección completa. En JSON, compruebe `coverage.status`, los archivos y el número esperado de servidores. Una exploración vacía o incompleta puede terminar con código 0. Los estados incluyen `COMPLETE`, `NO_INPUTS`, `NO_SERVERS`, `UNSUPPORTED`, `PARTIAL` y `ERROR`.

## Revisar cambios de configuración

La comparación con una línea base es opcional. Guarde una desde un archivo explícito de confianza:

```sh
umask 077
node scanner/check-mcp-posture.mjs --path .mcp.json --emit-baseline > .mcp-baseline.json
```

Después compare la nueva configuración:

```sh
node scanner/check-mcp-posture.mjs --path .mcp.json --baseline .mcp-baseline.json --json
```

La comparación identifica servidores nuevos, ampliaciones de permisos y casos ambiguos. No infiere eliminaciones cuando la inspección está incompleta. Por defecto estos cambios generan WARN. Una política permite subir su gravedad o aprobar una excepción vinculada a un único cambio y con fecha de vencimiento.

La línea base incluye una sal aleatoria y hashes de valores seleccionados. Aunque no contiene los valores originales, alguien que obtenga el archivo puede probar valores predecibles sin conexión. Manténgala privada y evite que una solicitud de cambios no confiable sustituya la línea base o la política de CI. Consulte la [guía de políticas](../policy.md).

## Revisar paquetes

La comprobación de cadena de suministro también es opcional:

```sh
node scanner/check-mcp-posture.mjs --path ./mcp.json --supply-chain --json
node scanner/check-mcp-posture.mjs --path ./mcp.json --supply-chain --lockfile package-lock.json
```

Compara versiones exactas reconocidas de paquetes npm y PyPI con un conjunto seleccionado de avisos incluido en el escáner. El lockfile es evidencia complementaria para entradas npm superiores. No se descarga ni se verifica el contenido instalado. No cubre todos los paquetes, avisos, dependencias transitivas o rangos. La fecha y el estado del conjunto de avisos aparecen en el resultado. Revise la [guía de cadena de suministro](../supply-chain.md).

## Informes y CI

El formato de texto es el predeterminado. Para automatización use JSON v1 o SARIF 2.1.0:

```sh
node scanner/check-mcp-posture.mjs --path .mcp.json --json > report.json
node scanner/check-mcp-posture.mjs --path .mcp.json --sarif > report.sarif
```

El [GitHub Action](../reporting.md) puede añadir anotaciones a líneas y cargar SARIF en GitHub Code Scanning. Ambas opciones se desactivan de forma predeterminada. La carga requiere el permiso `security-events: write` y envía el informe a GitHub. El Action exige cobertura completa y un código de salida cero. Para solicitudes de cambios no confiables, use permisos de solo lectura y datos de línea base de confianza.

Los formatos JSON y las líneas base tienen esquemas versionados. Mantenga compatibilidad comprobando la versión y evitando depender del texto legible o de los detalles internos de las reglas.

## Contribuir y aprender

El [catálogo de reglas](rules.md) explica qué comprueba cada regla. El [benchmark público](https://github.com/yamongsecurity/mcp-security-audit/tree/main/benchmark) mide el comportamiento con ejemplos sintéticos etiquetados previamente. La muestra es limitada y no predice la precisión en entornos reales.

El [estudio de red](https://github.com/yamongsecurity/mcp-security-audit/tree/main/audit) observa el comportamiento de versiones concretas dentro de contenedores. Es una investigación separada: ejecuta paquetes de terceros y puede necesitar conexión a servicios públicos. No es necesario para usar el escáner.

Para contribuir, consulte la [guía para colaboradores](https://github.com/yamongsecurity/mcp-security-audit/blob/main/CONTRIBUTING.md). Envíe errores con ejemplos sintéticos. Informe vulnerabilidades en privado según [SECURITY.md](../../SECURITY.md). Los identificadores de reglas, mensajes de CLI y contratos técnicos se mantienen en inglés; estos pueden cambiar con nuevas versiones.

## Documentación técnica

- [Reglas del escáner](rules.md)
- [Línea base y políticas](../policy.md)
- [Cadena de suministro sin conexión](../supply-chain.md)
- [Informes y GitHub Actions](../reporting.md)
- [Formato de escaneo y reglas de entrada](../scanning.md)
- [Política de seguridad](../../SECURITY.md)
