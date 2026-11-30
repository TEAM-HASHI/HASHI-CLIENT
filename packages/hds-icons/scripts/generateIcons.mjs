import { transform } from '@svgr/core'
import fs from 'node:fs/promises'
import path from 'node:path'
import prettier from 'prettier'
import { fileURLToPath } from 'node:url'

const SCRIPT_FILE = fileURLToPath(import.meta.url)
const SCRIPT_DIR = path.dirname(SCRIPT_FILE)
const PACKAGE_DIR = path.resolve(SCRIPT_DIR, '..')

const RAW_ICONS_DIR = path.join(PACKAGE_DIR, 'src/rawIcons')
const ICONS_DIR = path.join(PACKAGE_DIR, 'src/icons')
const BARREL_FILE = path.join(ICONS_DIR, 'index.ts')

const SVG_FILE_NAME_REGEX = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*\.svg$/
const GENERATED_ICON_FILE_REGEX = /^[A-Z][A-Za-z0-9]*Icon\.tsx$/

const convertToPascalCase = (fileName) => {
  return fileName
    .replace('.svg', '')
    .split('-')
    .map((word) => `${word[0].toUpperCase()}${word.slice(1)}`)
    .join('')
}

const checkIsSvgFileNameValid = (fileName) => {
  return SVG_FILE_NAME_REGEX.test(fileName)
}

const formatCode = async (code, parser) => {
  return prettier.format(code, {
    parser,
    semi: false,
    singleQuote: true,
  })
}

const checkComponentNameDuplicated = (svgFiles) => {
  const componentNames = new Map()

  svgFiles.forEach((svgFile) => {
    const componentName = `${convertToPascalCase(svgFile)}Icon`
    const duplicatedFileName = componentNames.get(componentName)

    if (duplicatedFileName) {
      throw new Error(
        `[hds-icons] 중복된 컴포넌트명이 생성됩니다: ${duplicatedFileName}, ${svgFile} → ${componentName}`,
      )
    }

    componentNames.set(componentName, svgFile)
  })
}

const validateSvgFiles = (svgFiles) => {
  svgFiles.forEach((svgFile) => {
    if (!checkIsSvgFileNameValid(svgFile)) {
      throw new Error(
        `[hds-icons] SVG 파일명은 kebab-case만 허용합니다: ${svgFile}`,
      )
    }
  })

  checkComponentNameDuplicated(svgFiles)
}

const generateIcons = async () => {
  const files = await fs.readdir(RAW_ICONS_DIR)
  const svgFiles = files.filter((file) => file.endsWith('.svg')).sort()

  validateSvgFiles(svgFiles)
  await fs.mkdir(ICONS_DIR, { recursive: true })

  for (const svgFile of svgFiles) {
    const componentName = `${convertToPascalCase(svgFile)}Icon`
    const svgPath = path.join(RAW_ICONS_DIR, svgFile)
    const outputPath = path.join(ICONS_DIR, `${componentName}.tsx`)

    const svgCode = await fs.readFile(svgPath, 'utf-8')

    const componentCode = await transform(
      svgCode,
      {
        icon: true,
        typescript: true,
        expandProps: 'end',
        jsxRuntime: 'automatic',
        prettier: false,
        plugins: ['@svgr/plugin-jsx'],
      },
      { componentName },
    )

    const formattedComponentCode = await formatCode(componentCode, 'typescript')

    await fs.writeFile(outputPath, formattedComponentCode)
  }

  // 원본 SVG 없이 관리하는 React 아이콘도 재생성 후 유지한다.
  const iconFiles = (await fs.readdir(ICONS_DIR))
    .filter((file) => GENERATED_ICON_FILE_REGEX.test(file))
    .sort()
  const exports = iconFiles.map((file) => {
    const componentName = file.replace('.tsx', '')
    return `export { default as ${componentName} } from './${componentName}'`
  })

  const barrelCode = `${exports.join('\n')}\n`
  const formattedBarrelCode = await formatCode(barrelCode, 'typescript')

  await fs.writeFile(BARREL_FILE, formattedBarrelCode)
}

generateIcons()
