import * as React from "react"
import * as SelectPrimitive from "@radix-ui/react-select"
import { Check, ChevronDown, ChevronUp } from "lucide-react"

import { cn } from "@/lib/utils"
import { Input } from "@/components/ui/input"

const Select = SelectPrimitive.Root

const SelectGroup = SelectPrimitive.Group

const SelectValue = SelectPrimitive.Value

const SelectTrigger = React.forwardRef(({ className, children, ...props }, ref) => (
    <SelectPrimitive.Trigger
        ref={ref}
        className={cn(
            "flex h-10 w-full items-center justify-between rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 [&>span]:line-clamp-1",
            className
        )}
        {...props}
    >
        {children}
        <SelectPrimitive.Icon asChild>
            <ChevronDown className="h-4 w-4 opacity-50" />
        </SelectPrimitive.Icon>
    </SelectPrimitive.Trigger>
))
SelectTrigger.displayName = SelectPrimitive.Trigger.displayName

const SelectScrollUpButton = React.forwardRef(({ className, ...props }, ref) => (
    <SelectPrimitive.ScrollUpButton
        ref={ref}
        className={cn("flex cursor-default items-center justify-center py-1", className)}
        {...props}
    >
        <ChevronUp className="h-4 w-4" />
    </SelectPrimitive.ScrollUpButton>
))
SelectScrollUpButton.displayName = SelectPrimitive.ScrollUpButton.displayName

const SelectScrollDownButton = React.forwardRef(({ className, ...props }, ref) => (
    <SelectPrimitive.ScrollDownButton
        ref={ref}
        className={cn("flex cursor-default items-center justify-center py-1", className)}
        {...props}
    >
        <ChevronDown className="h-4 w-4" />
    </SelectPrimitive.ScrollDownButton>
))
SelectScrollDownButton.displayName =
    SelectPrimitive.ScrollDownButton.displayName

const SelectLabel = React.forwardRef(({ className, ...props }, ref) => (
    <SelectPrimitive.Label
        ref={ref}
        className={cn("py-1.5 pl-8 pr-2 text-sm font-semibold", className)}
        {...props}
    />
))
SelectLabel.displayName = SelectPrimitive.Label.displayName

const SelectItem = React.forwardRef(({ className, children, ...props }, ref) => (
    <SelectPrimitive.Item
        ref={ref}
        className={cn(
            "relative flex w-full min-w-0 cursor-default select-none items-center rounded-sm py-1.5 pl-8 pr-2 text-sm whitespace-normal break-words outline-none focus:bg-accent focus:text-accent-foreground data-[disabled]:pointer-events-none data-[disabled]:opacity-50",
            className
        )}
        {...props}
    >
        <span className="absolute left-2 flex h-3.5 w-3.5 items-center justify-center">
            <SelectPrimitive.ItemIndicator>
                <Check className="h-4 w-4" />
            </SelectPrimitive.ItemIndicator>
        </span>

        <SelectPrimitive.ItemText className="min-w-0 break-words">{children}</SelectPrimitive.ItemText>
    </SelectPrimitive.Item>
))
SelectItem.displayName = SelectPrimitive.Item.displayName

const SelectSeparator = React.forwardRef(({ className, ...props }, ref) => (
    <SelectPrimitive.Separator
        ref={ref}
        className={cn("-mx-1 my-1 h-1 bg-muted", className)}
        {...props}
    />
))
SelectSeparator.displayName = SelectPrimitive.Separator.displayName

const getNodeText = (node) => {
    if (node === null || node === undefined) return ""
    if (typeof node === "string" || typeof node === "number") return String(node)
    if (Array.isArray(node)) return node.map(getNodeText).join(" ")
    if (React.isValidElement(node)) return getNodeText(node.props.children)
    return ""
}

const getTypeName = (type) => {
    if (!type) return ""
    if (typeof type === "string") return type
    return type.displayName || type.name || type.render?.displayName || type.render?.name || ""
}

const isTypeMatch = (nodeType, componentType) => {
    if (nodeType === componentType) return true

    const nodeName = getTypeName(nodeType)
    const componentName = getTypeName(componentType)
    if (!nodeName || !componentName) return false

    // React Fast Refresh can proxy component identities; display names remain stable.
    return nodeName === componentName
}

const stopKeyboardPropagation = (event) => {
    event.stopPropagation()
}

const filterSelectChildren = (children, query) => {
    const q = query.trim().toLowerCase()
    const nodes = React.Children.toArray(children)
    if (!q) return nodes

    const filtered = []
    nodes.forEach((node) => {
        if (!React.isValidElement(node)) return

        if (node.type === React.Fragment) {
            const fragmentChildren = filterSelectChildren(node.props.children, q)
            if (fragmentChildren.length > 0) {
                filtered.push(React.cloneElement(node, { children: fragmentChildren }))
            }
            return
        }

        if (isTypeMatch(node.type, SelectGroup)) {
            const groupChildren = filterSelectChildren(node.props.children, q)
            if (groupChildren.length > 0) {
                filtered.push(React.cloneElement(node, { children: groupChildren }))
            }
            return
        }

        if (isTypeMatch(node.type, SelectSeparator) || isTypeMatch(node.type, SelectLabel)) {
            return
        }

        if (isTypeMatch(node.type, SelectItem)) {
            const text = getNodeText(node.props.children).toLowerCase()
            if (text.includes(q)) {
                filtered.push(node)
            }
            return
        }

        if (node.props?.children) {
            const nestedChildren = filterSelectChildren(node.props.children, q)
            if (nestedChildren.length > 0) {
                filtered.push(React.cloneElement(node, { children: nestedChildren }))
                return
            }
        }

        const text = getNodeText(node.props?.children).toLowerCase()
        if (text.includes(q)) {
            filtered.push(node)
        }
    })

    return filtered
}

const SelectContent = React.forwardRef(
    (
        {
            className,
            children,
            position = "popper",
            searchable = true,
            searchPlaceholder = "Type to filter...",
            ...props
        },
        ref
    ) => {
        const [searchValue, setSearchValue] = React.useState("")
        const [page, setPage] = React.useState(0)
        const pageSize = 6
        const filteredChildren = React.useMemo(
            () => (searchable ? filterSelectChildren(children, searchValue) : React.Children.toArray(children)),
            [children, searchValue, searchable]
        )
        React.useEffect(() => setPage(0), [searchValue])
        const pageCount = Math.max(1, Math.ceil(filteredChildren.length / pageSize))
        const currentPage = Math.min(page, pageCount - 1)
        const visibleChildren = filteredChildren.slice(currentPage * pageSize, (currentPage + 1) * pageSize)

        return (
            <SelectPrimitive.Portal>
                <SelectPrimitive.Content
                    ref={ref}
                    className={cn(
                        "relative z-50 min-w-[8rem] rounded-md border bg-popover text-popover-foreground shadow-md data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2",
                        position === "popper" &&
                            "data-[side=bottom]:translate-y-1 data-[side=left]:-translate-x-1 data-[side=right]:translate-x-1 data-[side=top]:-translate-y-1",
                        className
                    )}
                    position={position}
                    {...props}
                >
                    {searchable && (
                        <div className="p-2 border-b border-border/60 bg-white/70">
                            <Input
                                value={searchValue}
                                onChange={(event) => setSearchValue(event.target.value)}
                                placeholder={searchPlaceholder}
                                className="h-9 rounded-full bg-white/80 border-border/60 text-sm shadow-soft-inset"
                                onKeyDown={stopKeyboardPropagation}
                                onKeyDownCapture={stopKeyboardPropagation}
                                onKeyUpCapture={stopKeyboardPropagation}
                                autoFocus
                            />
                        </div>
                    )}
                    <SelectPrimitive.Viewport
                        className={cn(
                            "p-1",
                            position === "popper" && "w-full min-w-[var(--radix-select-trigger-width)]"
                        )}
                    >
                        {visibleChildren.length > 0 ? (
                            visibleChildren
                        ) : (
                            <div className="px-3 py-2 text-sm text-muted-foreground">No results found</div>
                        )}
                    </SelectPrimitive.Viewport>
                    {pageCount > 1 && (
                        <div className="flex items-center justify-between gap-2 border-t px-2 py-1.5 text-xs">
                            <span aria-live="polite" className="text-muted-foreground">
                                {currentPage * pageSize + 1}-{Math.min((currentPage + 1) * pageSize, filteredChildren.length)} of {filteredChildren.length}
                            </span>
                            <div className="flex gap-1">
                                <button
                                    type="button"
                                    className="rounded border px-2 py-1 disabled:cursor-not-allowed disabled:opacity-40"
                                    disabled={currentPage === 0}
                                    onPointerDown={stopKeyboardPropagation}
                                    onKeyDown={stopKeyboardPropagation}
                                    onClick={() => setPage(currentPage - 1)}
                                >
                                    Previous
                                </button>
                                <button
                                    type="button"
                                    className="rounded border px-2 py-1 disabled:cursor-not-allowed disabled:opacity-40"
                                    disabled={currentPage >= pageCount - 1}
                                    onPointerDown={stopKeyboardPropagation}
                                    onKeyDown={stopKeyboardPropagation}
                                    onClick={() => setPage(currentPage + 1)}
                                >
                                    Next
                                </button>
                            </div>
                        </div>
                    )}
                </SelectPrimitive.Content>
            </SelectPrimitive.Portal>
        )
    }
)
SelectContent.displayName = SelectPrimitive.Content.displayName

export {
    Select,
    SelectGroup,
    SelectValue,
    SelectTrigger,
    SelectContent,
    SelectLabel,
    SelectItem,
    SelectSeparator,
    SelectScrollUpButton,
    SelectScrollDownButton,
}
