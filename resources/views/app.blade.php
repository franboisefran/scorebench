<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}">
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">

        <title inertia>{{ config('app.name', 'Laravel') }}</title>

        <link rel="icon" href="/favicon.svg?v=5" type="image/svg+xml">
        <link rel="apple-touch-icon" href="/images/scorebench-monogram.png">

        <link rel="icon" href="/favicon.svg?v=6" type="image/svg+xml">
        <link rel="apple-touch-icon" href="/images/scorebench-trophy.png">

        @routes
        @viteReactRefresh
        @vite(['resources/js/app.tsx', "resources/js/pages/{$page['component']}.tsx"])
        @inertiaHead
    </head>
    <body class="font-sans antialiased">
        @inertia
    </body>
</html>
