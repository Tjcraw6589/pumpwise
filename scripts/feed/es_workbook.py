"""Adapt MITECO's public hourly workbook to the existing Spain feed parser.

The XLS has the prices but no station IDs. Join to the ministry's public CSV
by location, postcode and road side. Never invent IDs or guess between ties.
"""
import csv
import io
import json
import sys
from collections import defaultdict
from urllib.request import Request, urlopen

import xlrd

BASE = "https://geoportalgasolineras.es/geoportal/"
FUELS = [
    "Precio Gasolina 95 E5", "Precio Gasolina 95 E10", "Precio Gasolina 95 E5 Premium",
    "Precio Gasolina 98 E5", "Precio Gasolina 98 E10", "Precio Gasoleo A",
    "Precio Gasoleo Premium", "Precio Gases licuados del petróleo", "Precio Gasolina 95 E85",
    "Precio Diésel Renovable",
]


def download(path):
    req = Request(BASE + path, headers={"User-Agent": "Pumpwise-feed/2.0 (+https://pumpwiseapp.com/)"})
    with urlopen(req, timeout=25) as response:
        return response.read(16_000_000)


def key(lon, lat, postcode, side):
    def coord(value):
        return round(float(str(value).replace(",", ".")), 6)
    return coord(lon), coord(lat), postcode.strip(), side.strip()


def convert(workbook, registry):
    ids = defaultdict(set)
    for row in csv.DictReader(io.StringIO(registry.decode("latin1")), delimiter="|", quoting=csv.QUOTE_NONE):
        if None in row or not row["Id"].isdigit():
            continue
        try:
            ids[key(row["CoordenadaXDec"], row["CoordenadaYDec"], row["CodPostal"], row["Margen"])].add(row["Id"])
        except ValueError:
            continue
    sheet = xlrd.open_workbook(file_contents=workbook).sheet_by_index(0)
    if sheet.cell_value(0, 0) != "Fecha:":
        raise ValueError("Unknown ministry workbook format")
    columns = [value.strip() for value in sheet.row_values(3)]
    fields = {name: name for name in ["Municipio", "Localidad", "Dirección", "Latitud", "Rótulo", "Horario"]}
    fields.update({"C.P.": "Código postal", "Longitud (WGS84)": "Longitud", "Tipo Venta": "Tipo venta"})
    for name in FUELS:
        fields[name] = name.replace("Gasolina", "gasolina").replace("Gasoleo", "gasóleo").replace(
            "Gases", "gases").replace("Diésel Renovable", "diesel renovable")
    indexes = {field: columns.index(column) for field, column in fields.items()}
    side = columns.index("Margen")
    stations = defaultdict(list)
    for i in range(4, sheet.nrows):
        values = sheet.row_values(i)
        station = {field: str(values[j]).strip() for field, j in indexes.items()}
        try:
            match = ids[key(station["Longitud (WGS84)"], station["Latitud"], station["C.P."], values[side])]
        except ValueError:
            continue
        if len(match) == 1:
            station["IDEESS"] = next(iter(match))
            stations[station["IDEESS"]].append(station)
    return {"Fecha": sheet.cell_value(0, 1), "ListaEESSPrecio": [s[0] for s in stations.values() if len(s) == 1]}


if __name__ == "__main__":
    data = convert(download("resources/files/preciosEESS_es.xls"),
                   download("downloadCSVEstacionesDeServicio?idProvincia="))
    json.dump(data, sys.stdout)
