// Metro turns an imported picture into something <Image> can show.
declare module '*.png' {
  const image: import('react-native').ImageSourcePropType
  export default image
}
