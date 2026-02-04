"use client"

import * as React from "react"
import { BarChart as RechartsBarChart, LineChart as RechartsLineChart, PieChart as RechartsPieChart, Bar, Line, Pie, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, Legend as RechartsLegend, ResponsiveContainer, Cell } from "recharts"
import { cn } from "@/lib/utils"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

// Import the chart components from the correct path
import { ChartContainer, ChartTooltip, ChartTooltipContent, ChartLegend, ChartLegendContent, ChartStyle } from "./chart"

// Re-export your existing chart components
export {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  ChartLegend,
  ChartLegendContent,
  ChartStyle,
} from "./chart"

interface ChartProps {
  data: any
  className?: string
  title?: string
  description?: string
}

const COLORS = [
  "hsl(221.2 83.2% 53.3%)",
  "hsl(262.1 83.3% 57.8%)",
  "hsl(346.8 77.2% 49.8%)",
  "hsl(24.6 95% 53.1%)",
  "hsl(142.1 76.2% 36.3%)",
]

export function BarChart({ data, className, title, description }: ChartProps) {
  const chartData = React.useMemo(() => {
    if (!data?.labels?.length) return []
    return data.labels.map((label: string, index: number) => ({
      name: label,
      value: data.datasets?.[0]?.data?.[index] || 0,
    }))
  }, [data])

  const chartConfig = React.useMemo(() => {
    const config: Record<string, any> = {}
    data?.datasets?.forEach((dataset: any, index: number) => {
      config[`dataset-${index}`] = {
        label: dataset.label || `Dataset ${index + 1}`,
        color: dataset.backgroundColor || COLORS[index % COLORS.length],
      }
    })
    return config
  }, [data])

  if (!data?.labels?.length) {
    return (
      <Card className={className}>
        <CardHeader>
          {title && <CardTitle>{title}</CardTitle>}
          {description && <p className="text-sm text-muted-foreground">{description}</p>}
        </CardHeader>
        <CardContent className="flex items-center justify-center h-64">
          <p className="text-muted-foreground">No data available</p>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className={className}>
      <CardHeader>
        {title && <CardTitle>{title}</CardTitle>}
        {description && <p className="text-sm text-muted-foreground">{description}</p>}
      </CardHeader>
      <CardContent>
        <div className="h-80 w-full">
          <ChartContainer config={chartConfig}>
            <RechartsBarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-border/50" />
              <XAxis 
                dataKey="name" 
                className="text-xs"
                tickLine={false}
                axisLine={false}
              />
              <YAxis 
                className="text-xs"
                tickLine={false}
                axisLine={false}
              />
              <ChartTooltip content={<ChartTooltipContent />} />
              <ChartLegend content={<ChartLegendContent />} />
              {data.datasets?.map((dataset: any, index: number) => (
                <Bar
                  key={index}
                  dataKey="value"
                  name={dataset.label || `Dataset ${index + 1}`}
                  fill={dataset.backgroundColor || COLORS[index % COLORS.length]}
                  radius={[4, 4, 0, 0]}
                />
              ))}
            </RechartsBarChart>
          </ChartContainer>
        </div>
      </CardContent>
    </Card>
  )
}

export function LineChart({ data, className, title, description }: ChartProps) {
  const chartData = React.useMemo(() => {
    if (!data?.labels?.length) return []
    return data.labels.map((label: string, index: number) => {
      const point: Record<string, any> = { name: label }
      data.datasets?.forEach((dataset: any, i: number) => {
        point[`dataset-${i}`] = dataset.data?.[index] || 0
      })
      return point
    })
  }, [data])

  const chartConfig = React.useMemo(() => {
    const config: Record<string, any> = {}
    data?.datasets?.forEach((dataset: any, index: number) => {
      config[`dataset-${index}`] = {
        label: dataset.label || `Dataset ${index + 1}`,
        color: dataset.borderColor || COLORS[index % COLORS.length],
      }
    })
    return config
  }, [data])

  if (!data?.labels?.length) {
    return (
      <Card className={className}>
        <CardHeader>
          {title && <CardTitle>{title}</CardTitle>}
          {description && <p className="text-sm text-muted-foreground">{description}</p>}
        </CardHeader>
        <CardContent className="flex items-center justify-center h-64">
          <p className="text-muted-foreground">No data available</p>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className={className}>
      <CardHeader>
        {title && <CardTitle>{title}</CardTitle>}
        {description && <p className="text-sm text-muted-foreground">{description}</p>}
      </CardHeader>
      <CardContent>
        <div className="h-80 w-full">
          <ChartContainer config={chartConfig}>
            <RechartsLineChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-border/50" />
              <XAxis 
                dataKey="name" 
                className="text-xs"
                tickLine={false}
                axisLine={false}
              />
              <YAxis 
                className="text-xs"
                tickLine={false}
                axisLine={false}
              />
              <ChartTooltip content={<ChartTooltipContent />} />
              <ChartLegend content={<ChartLegendContent />} />
              {data.datasets?.map((dataset: any, index: number) => (
                <Line
                  key={index}
                  type="monotone"
                  dataKey={`dataset-${index}`}
                  name={dataset.label || `Dataset ${index + 1}`}
                  stroke={dataset.borderColor || COLORS[index % COLORS.length]}
                  strokeWidth={2}
                  dot={false}
                  activeDot={{ r: 4 }}
                />
              ))}
            </RechartsLineChart>
          </ChartContainer>
        </div>
      </CardContent>
    </Card>
  )
}

export function PieChart({ data, className, title, description }: ChartProps) {
  const chartData = React.useMemo(() => {
    if (!data?.labels?.length) return []
    return data.labels.map((label: string, index: number) => ({
      name: label,
      value: data.datasets?.[0]?.data?.[index] || 0,
    }))
  }, [data])

  const chartConfig = React.useMemo(() => {
    const config: Record<string, any> = {}
    data?.labels?.forEach((label: string, index: number) => {
      config[label] = {
        label: label,
        color: data.datasets?.[0]?.backgroundColor?.[index] || COLORS[index % COLORS.length],
      }
    })
    return config
  }, [data])

  if (!data?.labels?.length) {
    return (
      <Card className={className}>
        <CardHeader>
          {title && <CardTitle>{title}</CardTitle>}
          {description && <p className="text-sm text-muted-foreground">{description}</p>}
        </CardHeader>
        <CardContent className="flex items-center justify-center h-64">
          <p className="text-muted-foreground">No data available</p>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className={className}>
      <CardHeader>
        {title && <CardTitle>{title}</CardTitle>}
        {description && <p className="text-sm text-muted-foreground">{description}</p>}
      </CardHeader>
      <CardContent>
        <div className="h-80 w-full">
          <ChartContainer config={chartConfig}>
            <RechartsPieChart>
              <Pie
                data={chartData}
                cx="50%"
                cy="50%"
                innerRadius={60}
                outerRadius={80}
                paddingAngle={2}
                dataKey="value"
                label={({ name, percent }) => 
                  `${name}: ${(percent * 100).toFixed(0)}%`
                }
                labelLine={false}
              >
                {chartData.map((entry: any, index: number) => (
                  <Cell 
                    key={`cell-${index}`} 
                    fill={data.datasets?.[0]?.backgroundColor?.[index] || COLORS[index % COLORS.length]} 
                  />
                ))}
              </Pie>
              <ChartTooltip 
                content={<ChartTooltipContent 
                  labelKey="name"
                  formatter={(value: any, name: any) => {
                    const numericValue = Number(value);
                    const total = chartData.reduce((sum: number, item: any) => sum + item.value, 0);
                    const percentage = total > 0 ? (numericValue / total) * 100 : 0;
                    return [
                      `${numericValue} (${percentage.toFixed(1)}%)`,
                      String(name)
                    ];
                  }}
                />} 
              />
              <ChartLegend content={<ChartLegendContent />} />
            </RechartsPieChart>
          </ChartContainer>
        </div>
      </CardContent>
    </Card>
  )
}
