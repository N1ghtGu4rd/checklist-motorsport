import {
  FuelLog,
  INVENTORY_CATEGORY_META,
  InventoryItem,
  Vehicle,
} from "@/types/garage";

function xmlEsc(v: string | number | null | undefined): string {
  return String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function downloadXmlExcel(filename: string, xml: string) {
  const blob = new Blob([xml], {
    type: "application/vnd.ms-excel;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

const COMMON_STYLES = `
  <Styles>
    <Style ss:ID="Default" ss:Name="Normal">
      <Alignment ss:Vertical="Center"/>
      <Font ss:FontName="Calibri" ss:Size="11" ss:Color="#0F172A"/>
    </Style>
    <Style ss:ID="TitleBanner">
      <Alignment ss:Horizontal="Left" ss:Vertical="Center"/>
      <Font ss:FontName="Calibri" ss:Size="16" ss:Bold="1" ss:Color="#FFFFFF"/>
      <Interior ss:Color="#0E1116" ss:Pattern="Solid"/>
      <Borders>
        <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="3" ss:Color="#FF5A1F"/>
      </Borders>
    </Style>
    <Style ss:ID="SubtitleBanner">
      <Alignment ss:Horizontal="Left" ss:Vertical="Center"/>
      <Font ss:FontName="Calibri" ss:Size="10" ss:Color="#CBD5E1"/>
      <Interior ss:Color="#151A22" ss:Pattern="Solid"/>
    </Style>
    <Style ss:ID="TableHeader">
      <Alignment ss:Horizontal="Center" ss:Vertical="Center"/>
      <Font ss:FontName="Calibri" ss:Size="11" ss:Bold="1" ss:Color="#FFFFFF"/>
      <Interior ss:Color="#1E293B" ss:Pattern="Solid"/>
      <Borders>
        <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="2" ss:Color="#FF5A1F"/>
      </Borders>
    </Style>
    <Style ss:ID="CellEven">
      <Alignment ss:Vertical="Center"/>
      <Interior ss:Color="#FFFFFF" ss:Pattern="Solid"/>
      <Borders>
        <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
      </Borders>
    </Style>
    <Style ss:ID="CellOdd">
      <Alignment ss:Vertical="Center"/>
      <Interior ss:Color="#F8FAFC" ss:Pattern="Solid"/>
      <Borders>
        <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
      </Borders>
    </Style>
    <Style ss:ID="NumKmEven">
      <Alignment ss:Horizontal="Right" ss:Vertical="Center"/>
      <NumberFormat ss:Format="#,##0.0&quot; km&quot;"/>
      <Interior ss:Color="#FFFFFF" ss:Pattern="Solid"/>
      <Borders><Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/></Borders>
    </Style>
    <Style ss:ID="NumKmOdd">
      <Alignment ss:Horizontal="Right" ss:Vertical="Center"/>
      <NumberFormat ss:Format="#,##0.0&quot; km&quot;"/>
      <Interior ss:Color="#F8FAFC" ss:Pattern="Solid"/>
      <Borders><Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/></Borders>
    </Style>
    <Style ss:ID="NumLitersEven">
      <Alignment ss:Horizontal="Right" ss:Vertical="Center"/>
      <NumberFormat ss:Format="0.00&quot; L&quot;"/>
      <Interior ss:Color="#FFFFFF" ss:Pattern="Solid"/>
      <Borders><Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/></Borders>
    </Style>
    <Style ss:ID="NumLitersOdd">
      <Alignment ss:Horizontal="Right" ss:Vertical="Center"/>
      <NumberFormat ss:Format="0.00&quot; L&quot;"/>
      <Interior ss:Color="#F8FAFC" ss:Pattern="Solid"/>
      <Borders><Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/></Borders>
    </Style>
    <Style ss:ID="NumPriceEven">
      <Alignment ss:Horizontal="Right" ss:Vertical="Center"/>
      <NumberFormat ss:Format="0.000&quot; €/L&quot;"/>
      <Interior ss:Color="#FFFFFF" ss:Pattern="Solid"/>
      <Borders><Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/></Borders>
    </Style>
    <Style ss:ID="NumPriceOdd">
      <Alignment ss:Horizontal="Right" ss:Vertical="Center"/>
      <NumberFormat ss:Format="0.000&quot; €/L&quot;"/>
      <Interior ss:Color="#F8FAFC" ss:Pattern="Solid"/>
      <Borders><Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/></Borders>
    </Style>
    <Style ss:ID="NumEurEven">
      <Alignment ss:Horizontal="Right" ss:Vertical="Center"/>
      <NumberFormat ss:Format="#,##0.00&quot; €&quot;"/>
      <Font ss:FontName="Calibri" ss:Size="11" ss:Bold="1" ss:Color="#047857"/>
      <Interior ss:Color="#FFFFFF" ss:Pattern="Solid"/>
      <Borders><Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/></Borders>
    </Style>
    <Style ss:ID="NumEurOdd">
      <Alignment ss:Horizontal="Right" ss:Vertical="Center"/>
      <NumberFormat ss:Format="#,##0.00&quot; €&quot;"/>
      <Font ss:FontName="Calibri" ss:Size="11" ss:Bold="1" ss:Color="#047857"/>
      <Interior ss:Color="#F8FAFC" ss:Pattern="Solid"/>
      <Borders><Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/></Borders>
    </Style>
    <Style ss:ID="NumConsEven">
      <Alignment ss:Horizontal="Right" ss:Vertical="Center"/>
      <NumberFormat ss:Format="0.00&quot; L/100&quot;"/>
      <Font ss:FontName="Calibri" ss:Size="11" ss:Bold="1" ss:Color="#EA580C"/>
      <Interior ss:Color="#FFF7ED" ss:Pattern="Solid"/>
      <Borders><Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#FED7AA"/></Borders>
    </Style>
    <Style ss:ID="NumConsOdd">
      <Alignment ss:Horizontal="Right" ss:Vertical="Center"/>
      <NumberFormat ss:Format="0.00&quot; L/100&quot;"/>
      <Font ss:FontName="Calibri" ss:Size="11" ss:Bold="1" ss:Color="#EA580C"/>
      <Interior ss:Color="#FFEDD5" ss:Pattern="Solid"/>
      <Borders><Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#FED7AA"/></Borders>
    </Style>
    <Style ss:ID="TotalLabel">
      <Alignment ss:Horizontal="Left" ss:Vertical="Center"/>
      <Font ss:FontName="Calibri" ss:Size="11" ss:Bold="1" ss:Color="#FFFFFF"/>
      <Interior ss:Color="#0E1116" ss:Pattern="Solid"/>
    </Style>
    <Style ss:ID="TotalKm">
      <Alignment ss:Horizontal="Right" ss:Vertical="Center"/>
      <Font ss:FontName="Calibri" ss:Size="11" ss:Bold="1" ss:Color="#FFFFFF"/>
      <NumberFormat ss:Format="#,##0.0&quot; km&quot;"/>
      <Interior ss:Color="#0E1116" ss:Pattern="Solid"/>
    </Style>
    <Style ss:ID="TotalLiters">
      <Alignment ss:Horizontal="Right" ss:Vertical="Center"/>
      <Font ss:FontName="Calibri" ss:Size="11" ss:Bold="1" ss:Color="#38BDF8"/>
      <NumberFormat ss:Format="0.00&quot; L&quot;"/>
      <Interior ss:Color="#0E1116" ss:Pattern="Solid"/>
    </Style>
    <Style ss:ID="TotalEur">
      <Alignment ss:Horizontal="Right" ss:Vertical="Center"/>
      <Font ss:FontName="Calibri" ss:Size="11" ss:Bold="1" ss:Color="#34D399"/>
      <NumberFormat ss:Format="#,##0.00&quot; €&quot;"/>
      <Interior ss:Color="#0E1116" ss:Pattern="Solid"/>
    </Style>
    <Style ss:ID="TotalCons">
      <Alignment ss:Horizontal="Right" ss:Vertical="Center"/>
      <Font ss:FontName="Calibri" ss:Size="11" ss:Bold="1" ss:Color="#FF5A1F"/>
      <NumberFormat ss:Format="0.00&quot; L/100&quot;"/>
      <Interior ss:Color="#0E1116" ss:Pattern="Solid"/>
    </Style>
    <Style ss:ID="LowStock">
      <Alignment ss:Horizontal="Center" ss:Vertical="Center"/>
      <Font ss:FontName="Calibri" ss:Size="10" ss:Bold="1" ss:Color="#B91C1C"/>
      <Interior ss:Color="#FEE2E2" ss:Pattern="Solid"/>
    </Style>
    <Style ss:ID="OkStock">
      <Alignment ss:Horizontal="Center" ss:Vertical="Center"/>
      <Font ss:FontName="Calibri" ss:Size="10" ss:Bold="1" ss:Color="#15803D"/>
      <Interior ss:Color="#DCFCE7" ss:Pattern="Solid"/>
    </Style>
  </Styles>
`;

export function exportFuelLogsToExcel(vehicle: Vehicle, logs: FuelLog[]) {
  const ordered = [...logs].sort((a, b) =>
    a.fill_date.localeCompare(b.fill_date)
  );
  const startRow = 5;
  const endRow = startRow + ordered.length - 1;

  const dataRows = ordered
    .map((log, idx) => {
      const odd = idx % 2 === 1;
      const cell = odd ? "CellOdd" : "CellEven";
      const kmS = odd ? "NumKmOdd" : "NumKmEven";
      const litS = odd ? "NumLitersOdd" : "NumLitersEven";
      const prS = odd ? "NumPriceOdd" : "NumPriceEven";
      const eurS = odd ? "NumEurOdd" : "NumEurEven";
      const consS = odd ? "NumConsOdd" : "NumConsEven";
      const r = startRow + idx;

      return `
      <Row ss:Height="22">
        <Cell ss:StyleID="${cell}"><Data ss:Type="String">${xmlEsc(log.fill_date)}</Data></Cell>
        <Cell ss:StyleID="${kmS}"><Data ss:Type="Number">${log.trip_km}</Data></Cell>
        <Cell ss:StyleID="${litS}"><Data ss:Type="Number">${log.liters}</Data></Cell>
        <Cell ss:StyleID="${prS}"><Data ss:Type="Number">${log.price_per_liter}</Data></Cell>
        <Cell ss:StyleID="${eurS}"><Data ss:Type="Number">${log.total_cost}</Data></Cell>
        <Cell ss:StyleID="${consS}" ss:Formula="=IF(RC[-4]&gt;0,(RC[-3]/RC[-4])*100,0)"><Data ss:Type="Number">${
          log.trip_km > 0 ? Number(((log.liters / log.trip_km) * 100).toFixed(2)) : 0
        }</Data></Cell>
        <Cell ss:StyleID="${eurS}" ss:Formula="=IF(RC[-5]&gt;0,(RC[-2]/RC[-5])*100,0)"><Data ss:Type="Number">${
          log.trip_km > 0 ? Number(((log.total_cost / log.trip_km) * 100).toFixed(2)) : 0
        }</Data></Cell>
        <Cell ss:StyleID="${cell}"><Data ss:Type="String">${xmlEsc(log.fuel_type)}</Data></Cell>
        <Cell ss:StyleID="${cell}"><Data ss:Type="String">${xmlEsc(log.station || "-")}</Data></Cell>
        <Cell ss:StyleID="${cell}"><Data ss:Type="String">${xmlEsc(log.notes || "")}</Data></Cell>
      </Row>`;
    })
    .join("");

  const totalRow =
    ordered.length > 0
      ? `
      <Row ss:Height="26">
        <Cell ss:StyleID="TotalLabel"><Data ss:Type="String">TOTAL / MEDIA</Data></Cell>
        <Cell ss:StyleID="TotalKm" ss:Formula="=SUM(R${startRow}C2:R${endRow}C2)"><Data ss:Type="Number">0</Data></Cell>
        <Cell ss:StyleID="TotalLiters" ss:Formula="=SUM(R${startRow}C3:R${endRow}C3)"><Data ss:Type="Number">0</Data></Cell>
        <Cell ss:StyleID="TotalLabel" ss:Formula="=AVERAGE(R${startRow}C4:R${endRow}C4)"><Data ss:Type="Number">0</Data></Cell>
        <Cell ss:StyleID="TotalEur" ss:Formula="=SUM(R${startRow}C5:R${endRow}C5)"><Data ss:Type="Number">0</Data></Cell>
        <Cell ss:StyleID="TotalCons" ss:Formula="=IF(RC[-4]&gt;0,(RC[-3]/RC[-4])*100,0)"><Data ss:Type="Number">0</Data></Cell>
        <Cell ss:StyleID="TotalEur" ss:Formula="=IF(RC[-5]&gt;0,(RC[-2]/RC[-5])*100,0)"><Data ss:Type="Number">0</Data></Cell>
        <Cell ss:StyleID="TotalLabel"><Data ss:Type="String">${ordered.length} repostajes</Data></Cell>
        <Cell ss:StyleID="TotalLabel"><Data ss:Type="String"></Data></Cell>
        <Cell ss:StyleID="TotalLabel"><Data ss:Type="String"></Data></Cell>
      </Row>`
      : "";

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
  xmlns:o="urn:schemas-microsoft-com:office:office"
  xmlns:x="urn:schemas-microsoft-com:office:excel"
  xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
  ${COMMON_STYLES}
  <Worksheet ss:Name="Consumos">
    <Table>
      <Column ss:Width="85"/>
      <Column ss:Width="95"/>
      <Column ss:Width="85"/>
      <Column ss:Width="85"/>
      <Column ss:Width="95"/>
      <Column ss:Width="98"/>
      <Column ss:Width="95"/>
      <Column ss:Width="95"/>
      <Column ss:Width="115"/>
      <Column ss:Width="180"/>

      <Row ss:Height="32">
        <Cell ss:MergeAcross="9" ss:StyleID="TitleBanner">
          <Data ss:Type="String">PITCHECK MOTORSPORT — REGISTRO DE CONSUMOS: ${xmlEsc(
            `${vehicle.make} ${vehicle.model} (${vehicle.year})`
          )}</Data>
        </Cell>
      </Row>
      <Row ss:Height="20">
        <Cell ss:MergeAcross="9" ss:StyleID="SubtitleBanner">
          <Data ss:Type="String">Motor: ${xmlEsc(
            vehicle.trim_engine || "N/D"
          )} | Exportado el ${xmlEsc(new Date().toLocaleDateString("es-ES"))}</Data>
        </Cell>
      </Row>
      <Row ss:Height="8"/>
      <Row ss:Height="26">
        <Cell ss:StyleID="TableHeader"><Data ss:Type="String">Fecha</Data></Cell>
        <Cell ss:StyleID="TableHeader"><Data ss:Type="String">Km Parciales</Data></Cell>
        <Cell ss:StyleID="TableHeader"><Data ss:Type="String">Litros</Data></Cell>
        <Cell ss:StyleID="TableHeader"><Data ss:Type="String">Precio/L</Data></Cell>
        <Cell ss:StyleID="TableHeader"><Data ss:Type="String">Total €</Data></Cell>
        <Cell ss:StyleID="TableHeader"><Data ss:Type="String">L / 100 km</Data></Cell>
        <Cell ss:StyleID="TableHeader"><Data ss:Type="String">€ / 100 km</Data></Cell>
        <Cell ss:StyleID="TableHeader"><Data ss:Type="String">Combustible</Data></Cell>
        <Cell ss:StyleID="TableHeader"><Data ss:Type="String">Gasolinera</Data></Cell>
        <Cell ss:StyleID="TableHeader"><Data ss:Type="String">Notas</Data></Cell>
      </Row>
      ${dataRows}
      ${totalRow}
    </Table>
  </Worksheet>
</Workbook>`;

  const safeName = `${vehicle.make}_${vehicle.model}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_");
  downloadXmlExcel(`consumos_${safeName}.xls`, xml);
}

export function exportInventoryToExcel(items: InventoryItem[]) {
  const rows = items
    .map((item, idx) => {
      const odd = idx % 2 === 1;
      const cell = odd ? "CellOdd" : "CellEven";
      const isLow = item.min_quantity > 0 && item.quantity <= item.min_quantity;
      const catLabel =
        (INVENTORY_CATEGORY_META[item.category] ?? INVENTORY_CATEGORY_META.otros)
          .label;
      return `
      <Row ss:Height="22">
        <Cell ss:StyleID="${cell}"><Data ss:Type="String">${xmlEsc(catLabel)}</Data></Cell>
        <Cell ss:StyleID="${cell}"><Data ss:Type="String">${xmlEsc(item.name)}</Data></Cell>
        <Cell ss:StyleID="${cell}"><Data ss:Type="Number">${item.quantity}</Data></Cell>
        <Cell ss:StyleID="${cell}"><Data ss:Type="String">${xmlEsc(item.unit)}</Data></Cell>
        <Cell ss:StyleID="${cell}"><Data ss:Type="Number">${item.min_quantity}</Data></Cell>
        <Cell ss:StyleID="${isLow ? "LowStock" : "OkStock"}"><Data ss:Type="String">${
          isLow ? "STOCK BAJO" : "OK"
        }</Data></Cell>
        <Cell ss:StyleID="${cell}"><Data ss:Type="String">${xmlEsc(item.location || "-")}</Data></Cell>
        <Cell ss:StyleID="${cell}"><Data ss:Type="String">${xmlEsc(item.notes || "")}</Data></Cell>
      </Row>`;
    })
    .join("");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
  xmlns:o="urn:schemas-microsoft-com:office:office"
  xmlns:x="urn:schemas-microsoft-com:office:excel"
  xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
  ${COMMON_STYLES}
  <Worksheet ss:Name="Inventario Garaje">
    <Table>
      <Column ss:Width="130"/>
      <Column ss:Width="210"/>
      <Column ss:Width="75"/>
      <Column ss:Width="65"/>
      <Column ss:Width="85"/>
      <Column ss:Width="95"/>
      <Column ss:Width="130"/>
      <Column ss:Width="200"/>
      <Row ss:Height="32">
        <Cell ss:MergeAcross="7" ss:StyleID="TitleBanner">
          <Data ss:Type="String">PITCHECK MOTORSPORT — INVENTARIO DE GARAJE Y CONSUMIBLES</Data>
        </Cell>
      </Row>
      <Row ss:Height="20">
        <Cell ss:MergeAcross="7" ss:StyleID="SubtitleBanner">
          <Data ss:Type="String">Total artículos: ${items.length} | Exportado el ${xmlEsc(
            new Date().toLocaleDateString("es-ES")
          )}</Data>
        </Cell>
      </Row>
      <Row ss:Height="8"/>
      <Row ss:Height="26">
        <Cell ss:StyleID="TableHeader"><Data ss:Type="String">Categoría</Data></Cell>
        <Cell ss:StyleID="TableHeader"><Data ss:Type="String">Producto / Herramienta</Data></Cell>
        <Cell ss:StyleID="TableHeader"><Data ss:Type="String">Cantidad</Data></Cell>
        <Cell ss:StyleID="TableHeader"><Data ss:Type="String">Unidad</Data></Cell>
        <Cell ss:StyleID="TableHeader"><Data ss:Type="String">Mínimo</Data></Cell>
        <Cell ss:StyleID="TableHeader"><Data ss:Type="String">Estado</Data></Cell>
        <Cell ss:StyleID="TableHeader"><Data ss:Type="String">Ubicación</Data></Cell>
        <Cell ss:StyleID="TableHeader"><Data ss:Type="String">Notas</Data></Cell>
      </Row>
      ${rows}
    </Table>
  </Worksheet>
</Workbook>`;

  downloadXmlExcel("inventario_garaje_pitcheck.xls", xml);
}
