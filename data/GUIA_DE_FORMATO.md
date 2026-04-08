# 🧩 Guía de Formato: Juego de Emparejamientos

Este juego utiliza una estructura de **Pares de Asociación**. Cada fila del archivo Excel o CSV representa una pareja de cartas que el alumno debe unir.

## Estructura del Archivo de Juego
Ubicación: `data/matching/`

El archivo **debe** tener estas dos columnas en la primera fila:

1.  **Termino**: Es el concepto corto, palabra clave o pregunta breve que aparecerá en una de las cartas.
2.  **Definicion**: Es la descripción, explicación o respuesta que aparecerá en la carta pareja.

### Ejemplo de Contenido (Excel o CSV):
| Termino | Definicion |
| :--- | :--- |
| Inclusión | Proceso de identificar y responder a la diversidad de las necesidades de todos los estudiantes. |
| Barreras (BAP) | Obstáculos que impiden el acceso, la participación y el aprendizaje. |
| DUA | Marco educativo para la enseñanza y el aprendizaje que ayuda a dar a todos igualdad de oportunidades. |

---
## Estructura del Archivo de Curso (Alumnos)
Ubicación: `data/courses/`

Solo necesita una columna:
1.  **Nombre**: El nombre completo del estudiante para que pueda identificarse al entrar al juego.

---
*Recomendación: Guarda los archivos como .xlsx (Excel) o .csv (codificación UTF-8) para evitar problemas con tildes.*
